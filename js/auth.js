// Global logout funksiyasi (barcha sahifalarda ishlaydi)
window.logout = function () {
    auth.signOut()
        .then(() => {
            window.location.href = 'index.html';
        })
        .catch(err => {
            console.error('Logout error:', err);
            alert('Chiqishda xatolik yuz berdi');
        });
};

// DOM yuklanganda ishga tushadi
document.addEventListener('DOMContentLoaded', () => {
    const loginForm = document.getElementById('loginForm');
    const errorMsg = document.getElementById('errorMsg');

    // Agar login form mavjud bo‘lsa (faqat index.html da)
    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }

    // Barcha sahifalarda: foydalanuvchi roli bo‘yicha yo‘naltirish
    auth.onAuthStateChanged(async (user) => {
        if (!user) {
            // Foydalanuvchi yo‘q → faqat login sahifasida bo‘lishi kerak
            if (!window.location.pathname.includes('index.html')) {
                window.location.href = 'index.html';
            }
            return;
        }

        try {
            const userDoc = await db.collection('users').doc(user.uid).get();

            if (!userDoc.exists) {
                console.warn('User document not found for UID:', user.uid);
                await auth.signOut();
                window.location.href = 'index.html';
                return;
            }

            const userData = userDoc.data();
            const currentPage = window.location.pathname.split('/').pop();

            // Admin va Employee sahifalarida to‘g‘ri rolni tekshirish
            if (currentPage === 'admin-dashboard.html' && userData.role !== 'admin') {
                window.location.href = 'employee-dashboard.html';
            } else if (currentPage === 'employee-dashboard.html' && userData.role !== 'employee') {
                window.location.href = 'admin-dashboard.html';
            } else if (currentPage === 'index.html') {
                // Login sahifasida bo‘lsa → to‘g‘ri dashboardga yo‘naltir
                window.location.href = userData.role === 'admin' ? 'admin-dashboard.html' : 'employee-dashboard.html';
            }
            // Boshqa sahifalar (masalan: about.html) → ruxsat beriladi

        } catch (error) {
            console.error('Auth state error:', error);
            await auth.signOut();
            window.location.href = 'index.html';
        }
    });
});

// Login funksiyasi
async function handleLogin(e) {
    e.preventDefault();

    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;
    const errorMsg = document.getElementById('errorMsg');
    const submitBtn = document.getElementById('submitBtn');
    const btnText = document.getElementById('btnText');
    const spinner = document.getElementById('loadingSpinner');

    // Loading
    submitBtn.disabled = true;
    btnText.textContent = 'Kirilmoqda';
    spinner.classList.remove('hidden');
    errorMsg.classList.add('hidden');

    try {
        await auth.signInWithEmailAndPassword(email, password);
        // onAuthStateChanged avtomatik yo‘naltiradi
    } catch (error) {
        let message = 'Kirishda xatolik yuz berdi';

        switch (error.code) {
            case 'auth/invalid-email':
                message = 'Email formati noto‘g‘ri';
                break;
            case 'auth/user-not-found':
            case 'auth/wrong-password':
                message = 'Email yoki parol noto‘g‘ri';
                break;
            case 'auth/too-many-requests':
                message = 'Juda ko‘p urinish. Keyinroq qayta urining';
                break;
            case 'auth/network-request-failed':
                message = 'Internet aloqasi yo‘q';
                break;
        }

        errorMsg.textContent = message;
        errorMsg.classList.remove('hidden');
    } finally {
        submitBtn.disabled = false;
        btnText.textContent = 'Kirish';
        spinner.classList.add('hidden');
    }
}