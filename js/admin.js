let currentUser = null;

// Helper: Get current month as YYYY-MM
function getCurrentMonthStr() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

// Logout
function logout() {
    auth.signOut().then(() => {
        window.location.href = 'index.html';
    }).catch(err => {
        alert('Logout failed: ' + err.message);
    });
}

// Tab Navigation (Fixed: use button element)
function showTab(button, tabName) {
    // Hide all tabs
    document.querySelectorAll('.tab-content').forEach(tab => tab.classList.add('hidden'));

    // Reset all buttons
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('bg-primary', 'text-white');
        btn.classList.add('bg-gray-200', 'text-gray-700');
    });

    // Show selected tab
    document.getElementById(`${tabName}Tab`).classList.remove('hidden');
    button.classList.remove('bg-gray-200', 'text-gray-700');
    button.classList.add('bg-primary', 'text-white');

    // Load data
    switch (tabName) {
        case 'employees': loadEmployees(); break;
        case 'attendance': loadAttendance(); break;
        case 'vacations': loadVacations(); break;
        case 'absences':
            loadAbsences();  // Bu endi absences.js dan keladi
            break;
        case 'attendance':
            loadAttendance();  // Bu endi attendance.js dan keladi
            break;
    }
}

// Auth State
auth.onAuthStateChanged(async (user) => {
    if (!user) {
        window.location.href = 'index.html';
        return;
    }

    currentUser = user;

    try {
        const userDoc = await db.collection('users').doc(user.uid).get();
        if (!userDoc.exists || userDoc.data().role !== 'admin') {
            alert('Access denied. Admin only.');
            logout();
            return;
        }

        const userData = userDoc.data();
        document.getElementById('adminName').textContent = `${userData.firstName} ${userData.lastName}`;

        // Default tab
        loadEmployees();
        document.querySelector('.tab-btn').click(); // Activate first tab
    } catch (err) {
        console.error(err);
        alert('Error loading user data');
    }
});

// Load Employees
async function loadEmployees() {
    const employeesList = document.getElementById('employeesList');
    employeesList.innerHTML = '<p>Loading...</p>';

    try {
        const snapshot = await db.collection('users').where('role', '==', 'employee').get();

        let html = `
            <table class="min-w-full divide-y divide-gray-200">
                <thead class="bg-gray-50">
                    <tr>
                        <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Name</th>
                        <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Email</th>
                        <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Position</th>
                        <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Shift</th>
                        <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
                    </tr>
                </thead>
                <tbody class="bg-white divide-y divide-gray-200">
        `;

        if (snapshot.empty) {
            html += `<tr><td colspan="5" class="text-center py-4 text-gray-500">No employees found</td></tr>`;
        } else {
            snapshot.forEach(doc => {
                const emp = doc.data();
                const shiftText = emp.shiftType === 'extended' ? '08:00-20:00' : '08:00-17:00';
                const shiftColor = emp.shiftType === 'extended' ? 'bg-purple-100 text-purple-800' : 'bg-blue-100 text-blue-800';
                html += `
                    <tr>
                        <td class="px-6 py-4 whitespace-nowrap">${escapeHtml(emp.firstName)} ${escapeHtml(emp.lastName)}</td>
                        <td class="px-6 py-4 whitespace-nowrap">${escapeHtml(emp.email)}</td>
                        <td class="px-6 py-4 whitespace-nowrap">${escapeHtml(emp.position || '-')}</td>
                        <td class="px-6 py-4 whitespace-nowrap">
                            <span class="px-2 py-1 text-xs rounded ${shiftColor}">${shiftText}</span>
                        </td>
                        <td class="px-6 py-4 whitespace-nowrap">
                            <button onclick="editEmployee('${doc.id}')" class="text-primary hover:text-blue-700 mr-3">Edit</button>
                            <button onclick="deleteEmployee('${doc.id}')" class="text-danger hover:text-red-700">Delete</button>
                        </td>
                    </tr>
                `;
            });
        }

        html += `</tbody></table>`;
        employeesList.innerHTML = html;

    } catch (error) {
        console.error('Error loading employees:', error);
        employeesList.innerHTML = '<p class="text-red-600">Error loading employees</p>';
    }
}

// XSS uchun escape funksiyasi
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Excel Export
async function exportToExcel() {
    try {
        const workbook = XLSX.utils.book_new();
        const monthStr = getCurrentMonthStr();

        const usersSnapshot = await db.collection('users').where('role', '==', 'employee').get();
        const attendanceDoc = await db.collection('attendance').doc(monthStr).get();
        const attendanceData = attendanceDoc.exists ? attendanceDoc.data() : {};

        const data = [['Name', 'Position', 'Shift', 'Date', 'Status', 'Check In', 'Check Out', 'Hours', 'Late']];

        usersSnapshot.forEach(userDoc => {
            const user = userDoc.data();
            const userAttendance = attendanceData[userDoc.id] || {};

            Object.keys(userAttendance).forEach(date => {
                const r = userAttendance[date];
                data.push([
                    `${user.firstName} ${user.lastName}`,
                    user.position || '',
                    user.shiftType || '',
                    date,
                    r.status || '',
                    r.checkInTime || '',
                    r.checkOutTime || '',
                    r.totalHours || '',
                    r.lateAlert ? 'Yes' : 'No'
                ]);
            });
        });

        const ws = XLSX.utils.aoa_to_sheet(data);
        XLSX.utils.book_append_sheet(workbook, ws, 'Attendance');
        XLSX.writeFile(workbook, `Attendance_${monthStr}.xlsx`);
    } catch (error) {
        console.error('Export error:', error);
        alert('Export failed');
    }
}

// Vacation Functions
async function loadVacations() {
    const list = document.getElementById('vacationsList');
    list.innerHTML = '<p>Loading...</p>';

    try {
        const snapshot = await db.collection('vacations').orderBy('dateSent', 'desc').get();
        let html = '';

        if (snapshot.empty) {
            html = '<p class="text-gray-500">No vacation requests</p>';
        } else {
            snapshot.forEach(doc => {
                const v = doc.data();
                const statusColor = v.status === 'approved' ? 'bg-success' : v.status === 'rejected' ? 'bg-danger' : 'bg-warning';
                html += `
                    <div class="border rounded-lg p-4 mb-4">
                        <div class="flex justify-between items-start">
                            <div>
                                <h3 class="font-bold">${escapeHtml(v.name)} ${escapeHtml(v.surname)}</h3>
                                <p class="text-sm text-gray-600">${escapeHtml(v.position)}</p>
                                <p class="text-sm mt-2"><strong>Purpose:</strong> ${escapeHtml(v.purpose)}</p>
                                <p class="text-sm"><strong>Duration:</strong> ${v.dateFrom} to ${v.dateTo}</p>
                            </div>
                            <div class="text-right">
                                <span class="px-3 py-1 rounded text-sm ${statusColor} text-white">${v.status}</span>
                                ${v.status === 'pending' ? `
                                    <div class="mt-2 flex gap-2">
                                        <button onclick="approveVacation('${doc.id}')" class="bg-success text-white px-3 py-1 rounded text-sm">Approve</button>
                                        <button onclick="rejectVacation('${doc.id}')" class="bg-danger text-white px-3 py-1 rounded text-sm">Reject</button>
                                    </div>
                                ` : ''}
                            </div>
                        </div>
                    </div>
                `;
            });
        }
        list.innerHTML = html;
    } catch (error) {
        console.error('Vacation load error:', error);
        list.innerHTML = '<p class="text-red-600">Error loading requests</p>';
    }
}

async function approveVacation(id) {
    await db.collection('vacations').doc(id).update({ status: 'approved' });
    loadVacations();
}

async function rejectVacation(id) {
    await db.collection('vacations').doc(id).update({ status: 'rejected' });
    loadVacations();
}

// Placeholder functions
// Modal ochish
function openAddEmployeeModal() {
    document.getElementById('addEmployeeModal').classList.remove('hidden');
    document.getElementById('addEmployeeForm').reset();
}

// Modal yopish
function closeAddEmployeeModal() {
    document.getElementById('addEmployeeModal').classList.add('hidden');
}

// Modal tashqarisiga bosilganda yopish
window.addEventListener('click', (e) => {
    const modal = document.getElementById('addEmployeeModal');
    if (e.target === modal) {
        closeAddEmployeeModal();
    }
});

// Formani saqlash
document.getElementById('addEmployeeForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();

    const firstName = document.getElementById('firstName').value.trim();
    const lastName = document.getElementById('lastName').value.trim();
    const email = document.getElementById('employeeEmail').value.trim();
    const password = document.getElementById('employeePassword').value;
    const position = document.getElementById('position').value.trim();
    const shiftType = document.getElementById('shiftType').value;

    const saveBtn = document.getElementById('saveEmployeeBtn');
    const saveText = document.getElementById('saveText');
    const spinner = document.getElementById('saveSpinner');

    // Loading
    saveBtn.disabled = true;
    saveText.textContent = 'Saqlanmoqda';
    spinner.classList.remove('hidden');

    try {
        // 1. Firebase Auth da yaratish
        const userCredential = await auth.createUserWithEmailAndPassword(email, password);
        const user = userCredential.user;

        // 2. Firestore ga saqlash
        await db.collection('users').doc(user.uid).set({
            firstName,
            lastName,
            email,
            role: 'employee',
            position,
            shiftType,
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });

        // Muvaffaqiyat
        closeAddEmployeeModal();
        loadEmployees(); // Jadvalni yangilash
        alert('Xodim muvaffaqiyatli qo‘shildi!');

    } catch (error) {
        let message = 'Xodim qo‘shishda xatolik';

        if (error.code === 'auth/email-already-in-use') {
            message = 'Bu email allaqachon ishlatilgan';
        } else if (error.code === 'auth/weak-password') {
            message = 'Parol juda zaif. Kamida 6 belgi';
        } else if (error.code === 'auth/invalid-email') {
            message = 'Email formati noto‘g‘ri';
        }

        alert(message);
    } finally {
        saveBtn.disabled = false;
        saveText.textContent = 'Saqlash';
        spinner.classList.add('hidden');
    }
});

function editEmployee(id) {
    alert(`Edit employee ID: ${id}`);
}

function deleteEmployee(id) {
    if (confirm("Are you sure you want to delete this employee?")) {
        db.collection('users').doc(id).delete()
            .then(() => loadEmployees())
            .catch(err => alert("Delete failed: " + err.message));
    }
}