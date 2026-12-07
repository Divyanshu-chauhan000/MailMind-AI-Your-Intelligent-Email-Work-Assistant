const express = require('express');
const cors = require('cors');
const path = require('path');
const { success } = require('zod');
require('dotenv').config( { path : path.resolve(__dirname , ".env")});

const {testConnection , pool} = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const gmailRoutes = require("./routes/gmailRoutes");
const aiRoutes = require("./routes/aiRoutes");
const productivityRoutes = require("./routes/productivityRoutes");


const app = express();

//middleware 
app.use(cors());
app.use(express.json({ limit: "12mb" }));



//this is health check api

app.get("/api/health" , async (req , res) =>{
  try{
    await pool.query("SELECT 1");

    res.status(200).json({
      success : true,
      message : "MailMind backend is running ",
      database : "Connected",
    });
  }
  catch(error){
    res.status(500).json({
       success : false,
       message : "Mailmind Database connection is failed"
    });
  }
});

// Authentication wale Routes

app.use("/api/auth" ,authRoutes);
app.use("/api/gmail", gmailRoutes);
app.use("/api/ai" , aiRoutes);
app.use("/api/productivity", productivityRoutes);


//starting the server

const PORT = process.env.PORT || 5000;
const startServer = async () =>{
  await testConnection();

  app.listen(PORT , () =>{
    console.log(`MailMind Server running on port ${PORT}`);
  });
};



startServer();