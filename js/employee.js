let currentUser = null;
let userProfile = null;

// Check authentication
auth.onAuthStateChanged(async (user) => {
    if (!user) {
        window.location.href = 'index.html';
        return;
    }

    currentUser = user;
    
    // Get user profile
    const userDoc = await db.collection('users').doc(user.uid).get();
    if (!userDoc.exists) {
        alert('User profile not found');
        logout();
        return;
    }

    userProfile = userDoc.data();
    document.getElementById('employeeName').textContent = `${userProfile.firstName} ${userProfile.lastName}`;

    // Check today's status
    checkTodayStatus();
});

// Check Today's Status
async function checkTodayStatus() {
    const today = formatDate(new Date());
    const monthStr = getCurrentMonthStr();

    try {
        const attendanceDoc = await db.collection('attendance').doc(monthStr).get();
        
        if (attendanceDoc.exists) {
            const data = attendanceDoc.data();
            const userAttendance = data[currentUser.uid] || {};
            const todayRecord = userAttendance[today];

            if (todayRecord) {
                document.getElementById('checkInBtn').disabled = true;
                document.getElementById('checkInBtn').classList.add('opacity-50', 'cursor-not-allowed');
                
                if (todayRecord.checkOutTime) {
                    document.getElementById('todayStatus').innerHTML = `
                        <p class="text-success">✓ Checked in at ${todayRecord.checkInTime}</p>
                        <p class="text-primary">→ Checked out at ${todayRecord.checkOutTime}</p>
                        <p class="font-bold">Total Hours: ${todayRecord.totalHours}h</p>
                    `;
                    document.getElementById('checkOutBtn').disabled = true;
                } else {
                    document.getElementById('checkOutBtn').disabled = false;
                    document.getElementById('checkOutBtn').classList.remove('opacity-50', 'cursor-not-allowed');
                    document.getElementById('todayStatus').innerHTML = `
                        <p class="text-success">✓ Checked in at ${todayRecord.checkInTime}</p>
                        ${todayRecord.lateAlert ? '<p class="text-warning">⚠ Late arrival</p>' : ''}
                    `;
                }
            }
        }
    } catch (error) {
        console.error('Error checking status:', error);
    }
}

// Check In Function
async function checkIn() {
    const now = new Date();
    const today = formatDate(now);
    const checkInTime = now.toTimeString().slice(0, 5); // HH:MM
    const monthStr = getCurrentMonthStr();

    // Geolocation check
    if (!navigator.geolocation) {
        alert('Geolocation is not supported by your browser');
        return;
    }

    navigator.geolocation.getCurrentPosition(async (position) => {
        // Office coordinates (replace with actual)
        const OFFICE_LAT = 41.2995;
        const OFFICE_LON = 69.2401;
        const MAX_DISTANCE = 0.1; // km

        const userLat = position.coords.latitude;
        const userLon = position.coords.longitude;

        // Simple distance calculation
        const distance = Math.sqrt(
            Math.pow(userLat - OFFICE_LAT, 2) + Math.pow(userLon - OFFICE_LON, 2)
        );

        if (distance > MAX_DISTANCE) {
            alert('You must be at the office location to check in');
            return;
        }

        // Check if late
        const lateAlert = checkInTime > '08:30';

        try {
            const attendanceRef = db.collection('attendance').doc(monthStr);
            
            await attendanceRef.set({
                [currentUser.uid]: {
                    [today]: {
                        status: '+',
                        checkInTime: checkInTime,
                        lateAlert: lateAlert,
                        checkOutTime: null,
                        totalHours: 0
                    }
                }
            }, { merge: true });

            alert(lateAlert ? '⚠ Late check-in recorded' : '✓ Check-in successful');
            checkTodayStatus();

        } catch (error) {
            console.error('Error checking in:', error);
            alert('Error recording check-in');
        }

    }, (error) => {
        alert('Unable to get your location');
    });
}

// Check Out Function
async function checkOut() {
    const now = new Date();
    const today = formatDate(now);
    const checkOutTime = now.toTimeString().slice(0, 5);
    const monthStr = getCurrentMonthStr();

    try {
        const attendanceDoc = await db.collection('attendance').doc(monthStr).get();
        const data = attendanceDoc.data();
        const todayRecord = data[currentUser.uid][today];

        // Calculate hours
        const checkIn = todayRecord.checkInTime;
        const checkInMinutes = parseInt(checkIn.split(':')[0]) * 60 + parseInt(checkIn.split(':')[1]);
        const checkOutMinutes = parseInt(checkOutTime.split(':')[0]) * 60 + parseInt(checkOutTime.split(':')[1]);
        const totalHours = ((checkOutMinutes - checkInMinutes) / 60).toFixed(2);

        // Check for early leave
        const shiftEnd = userProfile.shiftType === 'extended' ? '20:00' : '17:00';
        const earlyLeave = checkOutTime < shiftEnd;

        if (earlyLeave) {
            const reason = prompt('You are leaving early. Please provide a reason:');
            if (!reason) return;

            // Save early leave record
            await db.collection('absences').add({
                uid: currentUser.uid,
                dateReported: today,
                reason: reason,
                type: 'early-leave',
                status: 'pending',
                isMedical: false
            });
        }

        // Update attendance
        await db.collection('attendance').doc(monthStr).set({
            [currentUser.uid]: {
                [today]: {
                    ...todayRecord,
                    checkOutTime: checkOutTime,
                    totalHours: parseFloat(totalHours),
                    earlyLeaveReason: earlyLeave ? true : null
                }
            }
        }, { merge: true });

        alert('✓ Check-out successful');
        checkTodayStatus();

    } catch (error) {
        console.error('Error checking out:', error);
        alert('Error recording check-out');
    }
}

// Vacation Request Modal
function openVacationModal() {
    const purpose = prompt('Purpose of vacation:');
    if (!purpose) return;
    
    const dateFrom = prompt('From date (YYYY-MM-DD):');
    if (!dateFrom) return;
    
    const dateTo = prompt('To date (YYYY-MM-DD):');
    if (!dateTo) return;

    db.collection('vacations').add({
        uid: currentUser.uid,
        name: userProfile.firstName,
        surname: userProfile.lastName,
        position: userProfile.position,
        purpose: purpose,
        dateFrom: dateFrom,
        dateTo: dateTo,
        dateSent: formatDate(new Date()),
        status: 'pending'
    }).then(() => {
        alert('✓ Vacation request submitted');
    }).catch((error) => {
        console.error('Error submitting vacation:', error);
        alert('Error submitting request');
    });
}

// Absence Report Modal
function openAbsenceModal() {
    const reason = prompt('Reason for absence:');
    if (!reason) return;
    
    const returnDate = prompt('Expected return date (YYYY-MM-DD):');
    const isMedical = confirm('Is this a medical leave?');

    db.collection('absences').add({
        uid: currentUser.uid,
        dateReported: formatDate(new Date()),
        reason: reason,
        returnDate: returnDate || null,
        isMedical: isMedical,
        type: 'full-day',
        status: 'pending',
        employeeName : userProfile.firstName,
        position: userProfile.position
    }).then(() => {
        alert('✓ Absence report submitted');
    }).catch((error) => {
        console.error('Error submitting absence:', error);
        alert('Error submitting report');
    });
}
