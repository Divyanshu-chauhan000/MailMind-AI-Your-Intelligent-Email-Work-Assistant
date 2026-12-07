const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const User = require('../models/userModel');


const generateToken = (user) => {
 return jwt.sign( { id : user.id , email : user.email} , process.env.JWT_SECRET , { expiresIn : "7d"});
};


// register 
const register = async (req , res) =>{
  try{
    const { name , email , password } = req.body;
    
    if(!name?.trim() || !email?.trim() || !password){
      return res.status(400).json({
        success : false,
        message : "All the fields are required ",
      });
    }

    const normalisedEmail = email.trim().toLowerCase();

    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalisedEmail)){
      return res.status(400).json({
        success : false,
        message : "Invalid email address",
      });
    }

    if(password.length < 8){
       return res.status(400).json({
        success : false,
        message : "Password must be of atleast 8 characters",
       });
    }

    const existingUser = await User.findUserByEmail(normalisedEmail);


    if(existingUser){
      return res.status(409).json({
        success : false,
        message : "Email already existed",
      });
    }

    const passwordHash = await bcrypt.hash(password , 12);

    const userId = await User.createUser(
      name.trim(),
      normalisedEmail,
      passwordHash
    );

    const user = {
      id : userId,
      name : name.trim(),
      email : normalisedEmail
    };

    const token = generateToken(user);

    return res.status(201).json({
      success : true,
      message : "Account created Successfully",
      token ,
      user
    });
  }
  catch(error){
    if(error.code === "ER_DUP_ENTRY"){
      return res.status(409).json({
        success: false,
        message: "User already registered",
      });
    }

    console.error("Register Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Registration failed",
    });
  }
};

//login

const login = async (req , res) =>{
  try{
    const {email , password} = req.body;
    
    if(!email?.trim() || !password){
      return res.status(400).json({
        success :  false,
        message : "Email and Password are required",
      });
    }

    const normalisedEmail = email.trim().toLowerCase();

    const user = await User.findUserByEmail(normalisedEmail);

    if(!user){
      return res.status(401).json({
        success : false,
        message : "Invalid email or password",
      });
    }

    const isMatch = await bcrypt.compare(
      password , user.password_hash
    );


    if(!isMatch){
            return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

      const token = generateToken(user);

    return res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
    });
  }
  catch(error){
    console.error("Login Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Login failed",
    });
  }
}


//current user

const getMe = async (req, res) => {
  try {
    const user = await User.findUserById(req.user.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    return res.status(200).json({
      success: true,
      user,
    });

  } catch (error) {
    console.error("Get Profile Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch profile",
    });
  }
};

const updateProfile = async (req, res) => {
  const name = req.body.name;
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 100) {
    return res.status(400).json({ success: false, message: 'Name must be between 1 and 100 characters' });
  }
  try {
    await User.updateUserName(req.user.id, name.trim());
    const user = await User.findUserById(req.user.id);
    return res.json({ success: true, user });
  } catch (error) {
    console.error('Update profile failed:', error.message);
    return res.status(500).json({ success: false, message: 'Unable to update profile' });
  }
};

const changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (typeof currentPassword !== 'string' || typeof newPassword !== 'string' || newPassword.length < 8) {
    return res.status(400).json({ success: false, message: 'Provide your current password and a new password of at least 8 characters' });
  }
  try {
    const user = await User.findUserPasswordById(req.user.id);
    if (!user || !(await bcrypt.compare(currentPassword, user.password_hash))) {
      return res.status(401).json({ success: false, message: 'Current password is incorrect' });
    }
    await User.updateUserPassword(req.user.id, await bcrypt.hash(newPassword, 12));
    return res.json({ success: true, message: 'Password changed successfully' });
  } catch (error) {
    console.error('Change password failed:', error.message);
    return res.status(500).json({ success: false, message: 'Unable to change password' });
  }
};

module.exports = {
  register,
  login,
  getMe,
  updateProfile,
  changePassword,
};
