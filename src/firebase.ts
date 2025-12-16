import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// Replace these values with your Firebase Project Configuration
// You generally put these in a .env file (e.g. REACT_APP_API_KEY) for Vercel
const firebaseConfig = {
  apiKey: "AIzaSyAtbzvGBQUDksjB8BY_RmR5VwdkQtkKkWU",
  authDomain: "projectv2-a5e92.firebaseapp.com",
  projectId: "projectv2-a5e92",
  storageBucket: "projectv2-a5e92.firebasestorage.app",
  messagingSenderId: "473957986972",
  appId: "1:473957986972:web:3f9f19ec9f1d2fb898b359",
  measurementId: "G-S46Z4GDREE"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);