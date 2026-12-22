import API_URL from "../config/api";
import axios from "axios";

const USER_API_URL = `${API_URL}/api/users`;

export const registerUser = async (userData) => {
    const response = await axios.post(
        `${USER_API_URL}/register`,
        userData
    );

    return response.data;
};

export const loginUser = async (loginData) => {
    const response = await axios.post(
        `${USER_API_URL}/login`,
        loginData
    );

    return response.data;
};