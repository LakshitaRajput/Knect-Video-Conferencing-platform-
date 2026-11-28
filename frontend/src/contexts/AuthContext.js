import axios from "axios";
import { createContext, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import server from "../environment";

export const AuthContext = createContext({})

const client = axios.create({
    baseURL: `${server}/api/v1/users`
})

export const AuthProvider = ({children}) => {
    const [userData, setUserData] = useState({});
 
    const router = useNavigate();

    const handleRegister = async(name, username, password) => {
        const request = await client.post("/register", {
            name,
            username,
            password,
        });
        return request.data.message;
    }

    const handleLogin = async(username, password) => {
        const request = await client.post("/login", {
            username,
            password,
        });
        localStorage.setItem("token", request.data.token);
        return request.data;
    }
    

    const getHistoryOfUser = async() => {
        try{
            let request = await client.get("/get_all_activity", {params:
                {
                    token: localStorage.getItem("token")
                }
            });
            return request.data;
        } catch (error) {
            console.error("Failed to get user activity:", error);
            return null;
        }
    }
    const addToUserHistory = async(meetingCode) => {
        try{
            let request = await client.post("/add_to_activity", {
                token: localStorage.getItem("token"),
                meeting_code: meetingCode
            })
            return request
        }catch(e){
            throw e;
        }
    }

    const data = {userData, setUserData, addToUserHistory, getHistoryOfUser, handleRegister, handleLogin, router};
    return (
        <AuthContext.Provider value={data}>{children}</AuthContext.Provider>
    )
}