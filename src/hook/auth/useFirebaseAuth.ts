import { auth } from "@/config/firebase";
import { authUser } from "@/model/auth/user";
import { FirebaseError } from "firebase/app";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
} from "firebase/auth";
import { useCallback } from "react";
import { toast } from "react-toastify";

export const useFirebaseAuth = (
  req: authUser,
  isLogin: boolean,
): (() => Promise<void>) => {
  return useCallback(async () => {
    try {
      if (isLogin) {
        const userCredential = await signInWithEmailAndPassword(
          auth,
          req.email,
          req.password,
        );
        const token = await userCredential.user.getIdToken();
        sessionStorage.setItem("firebaseToken", token);
        return;
      }

      const userCredential = await createUserWithEmailAndPassword(
        auth,
        req.email,
        req.password,
      );
      await updateProfile(userCredential.user, {
        displayName: req.userName,
      });
    } catch (error) {
      const firebaseError = error as FirebaseError;
      let errorMessage: string;

      if (firebaseError.code === "auth/invalid-email") {
        errorMessage = "Please enter a valid email address.";
      } else if (
        firebaseError.code === "auth/invalid-credential" ||
        firebaseError.code === "auth/wrong-password" ||
        firebaseError.code === "auth/user-not-found"
      ) {
        errorMessage = "Invalid email or password.";
      } else if (firebaseError.code === "auth/email-already-in-use") {
        errorMessage = "This email is already in use.";
      } else if (firebaseError.code === "auth/weak-password") {
        errorMessage = "Please choose a stronger password.";
      } else {
        errorMessage = firebaseError.message || "Authentication failed.";
      }

      toast.error(errorMessage);
    }
  }, [isLogin, req.email, req.password, req.userName]);
};
