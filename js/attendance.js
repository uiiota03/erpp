// js/attendance.js
async function loadAttendance() {
    const tableContainer = document.getElementById('attendanceTable');
    tableContainer.innerHTML = '<p class="text-gray-500">Yuklanmoqda...</p>';

    try {
        const monthStr = getCurrentMonthStr(); // 2025-11
        const [usersSnapshot, attendanceDoc] = await Promise.all([
            db.collection('users').where('role', '==', 'employee').get(),
            db.collection('attendance').doc(monthStr).get()
        ]);

        const attendanceData = attendanceDoc.exists ? attendanceDoc.data() : {};

        let html = `
            <div class="overflow-x-auto">
                <table class="min-w-full divide-y divide-gray-200">
                    <thead class="bg-gray-50">
                        <tr>
                            <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Xodim</th>
                            <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Sana</th>
                            <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                            <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Kirish</th>
                            <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Chiqish</th>
                            <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Soatlar</th>
                            <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Kechikish</th>
                        </tr>
                    </thead>
                    <tbody class="bg-white divide-y divide-gray-200 text-sm">
        `;

        if (usersSnapshot.empty) {
            html += `<tr><td colspan="7" class="text-center py-8 text-gray-500">Xodimlar topilmadi</td></tr>`;
        } else {
            let hasData = false;

            usersSnapshot.forEach(userDoc => {
                const user = userDoc.data();
                const userAttendance = attendanceData[userDoc.id] || {};

                Object.keys(userAttendance).forEach(date => {
                    hasData = true;
                    const record = userAttendance[date];
                    const status = record.status || '—';
                    const statusColor = 
                        status === 'present' ? 'bg-success text-white' :
                        status === 'absent' ? 'bg-danger text-white' :
                        status === 'late' ? 'bg-warning text-white' : 'bg-gray-200 text-gray-700';

                    const lateIcon = record.lateAlert ? '<span class="text-red-600 ml-1">Late</span>' : '';

                    html += `
                        <tr class="hover:bg-gray-50">
                            <td class="px-4 py-3 whitespace-nowrap">
                                <div class="flex items-center">
                                    <div class="w-8 h-8 rounded-full bg-primary text-white flex items-center justify-center text-xs font-bold">
                                        ${user.firstName[0]}${user.lastName[0]}
                                    </div>
                                    <div class="ml-3">
                                        <div class="font-medium text-gray-900">${escapeHtml(user.firstName)} ${escapeHtml(user.lastName)}</div>
                                        <div class="text-xs text-gray-500">${escapeHtml(user.position || '—')}</div>
                                    </div>
                                </div>
                            </td>
                            <td class="px-4 py-3 whitespace-nowrap">${formatDate(date)}</td>
                            <td class="px-4 py-3 whitespace-nowrap">
                                <span class="px-2 py-1 text-xs rounded-full ${statusColor}">
                                    ${status === 'present' ? 'Hozir' : status === 'absent' ? 'Yo‘q' : status === 'late' ? 'Kech' : status}
                                </span>
                            </td>
                            <td class="px-4 py-3 whitespace-nowrap">${record.checkInTime || '—'}</td>
                            <td class="px-4 py-3 whitespace-nowrap">${record.checkOutTime || '—'}</td>
                            <td class="px-4 py-3 whitespace-nowrap">${record.totalHours || '—'}</td>
                            <td class="px-4 py-3 whitespace-nowrap">${lateIcon}</td>
                        </tr>
                    `;
                });
            });

            if (!hasData) {
                html += `<tr><td colspan="7" class="text-center py-8 text-gray-500">Bu oy uchun davomat ma'lumotlari yo'q</td></tr>`;
            }
        }

        html += `</tbody></table></div>`;
        tableContainer.innerHTML = html;

    } catch (error) {
        console.error('Davomat yuklashda xato:', error);
        tableContainer.innerHTML = `
            <div class="text-center py-8">
                <p class="text-danger">Ma'lumotlarni yuklashda xatolik yuz berdi</p>
            </div>
        `;
    }
}

// Helper: XSS oldini olish
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Helper: Sana formatlash (01 Nov)
function formatDate(dateStr) {
    const [year, month, day] = dateStr.split('-');
    const date = new Date(year, month - 1, day);
    return date.toLocaleDateString('uz-UZ', { day: 'numeric', month: 'short' });
}