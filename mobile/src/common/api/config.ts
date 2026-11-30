import { Platform } from "react-native";

// Where the backend is. Set EXPO_PUBLIC_API_URL (for example in mobile/.env) to point the app at any server:
//   Android emulator -> http://10.0.2.2:8080/api/v1   (the emulator's name for the computer's localhost)
//   iOS simulator    -> http://localhost:8080/api/v1
//   a real phone     -> http://<the computer's LAN address>:8080/api/v1
const fallback = Platform.OS === "android" ? "http://10.0.2.2:8080/api/v1" : "http://localhost:8080/api/v1";
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || fallback).replace(/\/+$/, "");
export const FILES_URL = API_URL.replace(/\/api\/v1$/, "");
