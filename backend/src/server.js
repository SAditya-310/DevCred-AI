const express = require("express");
const dotenv = require("dotenv");
const cors = require("cors");
const connectDB = require("./config/db");
dotenv.config();

const app = express();
app.use(cors({
    origin: "http://localhost:5173"
}));

app.use(express.json());
connectDB();
app.get("/api/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "DevCred AI backend is running"
    });
});

const PORT = process.env.PORT || 5000;
const githubRoutes = require("./routes/github_routes");

app.use("/api/github", githubRoutes);

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});