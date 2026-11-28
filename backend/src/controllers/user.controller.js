import httpStatus from "http-status";
import {User} from "../models/user.model.js";  
import bcrypt, {hash} from "bcrypt"
import crypto from "crypto";
import {Meeting} from "../models/meeting.model.js";

const login = async(req, res) => {
    const {username, password} = req.body;
    if(!username || !password){
        return res.status(httpStatus.BAD_REQUEST).json({error: "Username and Password are required"});
    }
    try{
        const user = await User.findOne({username});
        if(!user){
            return res.status(httpStatus.NOT_FOUND).json({error: "User not found"});
        }
        // const isMatch = await bcrypt.compare(password, user.password);
        // if(!isMatch){
        //     return res.status(httpStatus.UNAUTHORIZED).json({error: "Invalid credentials"});
        // }
        // return res.status(httpStatus.OK).json({message: "Login successful", user});
        // return res.json(user);
        let isPasswordCorrect = await bcrypt.compare(password, user.password);
        if(isPasswordCorrect){
            let token = crypto.randomBytes(20).toString("hex");
            user.token = token; 
            await user.save();
            return res.status(httpStatus.OK).json({message: "Login successful", token: token});
        }else{
            return res.status(httpStatus.UNAUTHORIZED).json({error: "Invalid credentials"});
        }

    } catch (error) {
        return res.status(httpStatus.BAD_REQUEST).json({error: error.message});
    }
}

const register = async(req, res) => {
    const {name, username, password} = req.body;
    if (!name || !username || !password) {
        return res.status(httpStatus.BAD_REQUEST).json({
            error: "Name, username, and password are required",
        });
    }

    try{
        const existingUser = await User.findOne({username});
        if (existingUser) {
            return res.status(httpStatus.CONFLICT).json({error: "Username already exists"});
        }
        const hashedPassword = await bcrypt.hash(password, 10);
        const newUser = await User.create({name, username, password: hashedPassword});
        return res.status(httpStatus.CREATED).json({message: "User registered successfully", user: newUser });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(httpStatus.CONFLICT).json({error: "Username already exists"});
        }
        return res.status(httpStatus.BAD_REQUEST).json({error: error.message});        
    }
}

const getUserHistory = async(req, res) => {
    const {token} = req.query;
    if (!token) {
        return res.status(httpStatus.BAD_REQUEST).json({error: "Token is required"});
    }

    try{
        const user = await User.findOne({token});
        if (!user) {
            return res.status(httpStatus.NOT_FOUND).json({error: "User not found"});
        }
        const meetings = await Meeting.find({user_id: user.username});
        return res.status(httpStatus.OK).json(meetings);
    } catch (error) {
        return res.status(httpStatus.BAD_REQUEST).json({error: error.message});
    }
}

const addToHistory = async(req, res) => {
    const {token, meeting_code} = req.body;
    if (!token || !meeting_code) {
        return res.status(httpStatus.BAD_REQUEST).json({
            error: "Token and meeting code are required"
        });
    }

    try{
        const user = await User.findOne({token});
        if (!user) {
            return res.status(httpStatus.NOT_FOUND).json({error: "User not found"});
        }

        const newMeeting = new Meeting({
            user_id: user.username,
            meetingCode: meeting_code,
        })
        await newMeeting.save();

        return res.status(httpStatus.CREATED).json({message: "Added code to history"});
    } catch(error) {
        return res.status(httpStatus.BAD_REQUEST).json({error: error.message});
    }
}

export {login, register, getUserHistory, addToHistory};