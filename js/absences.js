// js/absences.js
async function loadAbsences() {
    const absencesList = document.getElementById('absencesList');
    absencesList.innerHTML = '<p class="text-gray-500">Yuklanmoqda...</p>';

    try {
        // Firestore'dan absence reportlarni olish
        const snapshot = await db.collection('absences')
            .orderBy('dateReported', 'desc')
            .get();

        let html = '';

        if (snapshot.empty) {
            html = `
                <div class="text-center py-8">
                    <p class="text-gray-500">Hech qanday absence report topilmadi</p>
                </div>
            `;
        } else {
            snapshot.forEach(doc => {
                const data = doc.data();
                const statusColor = 
                    data.status === 'approved' ? 'bg-success' :
                    data.status === 'rejected' ? 'bg-danger' : 'bg-warning';

                const statusText = 
                    data.status === 'approved' ? 'Tasdiqlangan' :
                    data.status === 'rejected' ? 'Rad etilgan' : 'Kutilmoqda';

                html += `
                    <div class="border rounded-lg p-5 mb-4 hover:shadow-md transition-shadow">
                        <div class="flex justify-between items-start">
                            <div class="flex-1">
                                <div class="flex items-center gap-3 mb-2">
                                    <span class="font-semibold text-gray-800">
                                        ${escapeHtml(data.employeeName || 'Noma\'lum')}
                                    </span>
                                    <span class="text-xs px-2 py-1 rounded text-white ${statusColor}">
                                        ${statusText}
                                    </span>
                                </div>
                                <div class="text-sm text-gray-600 space-y-1">
                                    <p><strong>Sana:</strong> ${formatDate(data.dateReported)}</p>
                                    <p><strong>Turi:</strong> ${escapeHtml(data.type || '—')}</p>
                                    ${data.reason ? `<p><strong>Sabab:</strong> ${escapeHtml(data.reason)}</p>` : ''}
                                    ${data.returnDate ? `<p><strong>Qaytish sanasi:</strong> ${formatDate(data.returnDate)}</p>` : ''}
                                    ${data.isMedical ? '<span class="inline-block mt-1 text-xs bg-red-100 text-red-800 px-2 py-1 rounded">Tibbiy</span>' : ''}
                                </div>
                            </div>
                            <div class="text-right text-sm text-gray-500">
                                <p>${formatTimeAgo(data.dateReported)}</p>
                            </div>
                        </div>
                    </div>
                `;
            });
        }

        absencesList.innerHTML = html;

    } catch (error) {
        console.error('Absence yuklashda xato:', error);
        absencesList.innerHTML = `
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

// Helper: Sana formatlash
function formatDate(timestamp) {
    if (!timestamp) return '—';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleDateString('uz-UZ', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
}

// Helper: "2 soat oldin" kabi
function formatTimeAgo(timestamp) {
    if (!timestamp) return '';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    const now = new Date();
    const diff = now - date;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) return `${days} kun oldin`;
    if (hours > 0) return `${hours} soat oldin`;
    if (minutes > 0) return `${minutes} daqiqa oldin`;
    return 'Hozirgina';
}

// Eksport qilish (agar boshqa fayllarda ishlatilsa)
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { loadAbsences };
}