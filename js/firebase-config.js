// Firebase Configuration
const firebaseConfig = {
    apiKey: "AIzaSyCMDvmgyJU5WClph6bijAWSQ9Kwa7a7oTs",
    authDomain: "erpp-3d16f.firebaseapp.com",
    projectId: "erpp-3d16f",
    storageBucket: "erpp-3d16f.firebasestorage.app",
    messagingSenderId: "661862220913",
    appId: "1:661862220913:web:74549aadde0a9e2bd587d0",
    measurementId: "G-CHRNVYK55J"
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);

// Firebase services — GLOBAL qilish
window.auth = firebase.auth();
window.db = firebase.firestore(); // ← BU YERDA window.db!

// Helper functions (ixtiyoriy, global)
window.getCurrentUser = function () {
    return auth.currentUser;
};

window.formatDate = function (date) {
    return new Date(date).toISOString().split('T')[0];
};

window.getCurrentMonthStr = function () {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};