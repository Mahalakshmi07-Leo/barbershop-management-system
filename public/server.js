const express = require("express");
const sqlite3 = require("sqlite3").verbose();
const path = require("path");
const dotenv = require("dotenv");
const session = require("express-session");

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// ==============================
// MIDDLEWARE
// ==============================

app.use(express.json());

app.set("trust proxy", 1);

app.use(session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        maxAge: 30 * 60 * 1000
    }
}));

// ==============================
// PROTECT ADMIN DASHBOARD
// ==============================

app.use((req, res, next) => {

    if (
        req.path === "/admin.html" &&
        !req.session.isAdmin
    ) {
        return res.redirect("/login.html");
    }

    next();
});

// Serve frontend files
app.use(express.static(path.join(__dirname, "public")));
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "index.html"));
});
// ==============================
// DATABASE CONNECTION
// ==============================

const db = new sqlite3.Database(
    process.env.DB_PATH || path.join(__dirname, "barbershop.db"),
    (err) => {
        if (err) {
            console.error("Database connection error:", err.message);
        } else {
            console.log("Database connected successfully");
        }
    }
);

// Create bookings table
db.serialize(() => {

    db.run(`
        CREATE TABLE IF NOT EXISTS bookings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            customerName TEXT,
            phoneNumber TEXT,
            date TEXT,
            time TEXT,
            service TEXT,
            status TEXT DEFAULT 'Pending'
        )
    `);

    // Add status column for older databases
    db.run(`
        ALTER TABLE bookings
        ADD COLUMN status TEXT DEFAULT 'Pending'
    `, (err) => {

        if (err && !err.message.includes("duplicate column name")) {
            console.log("Status column:", err.message);
        }

    });

});

// ==============================
// ADMIN AUTHENTICATION
// ==============================

function requireAdmin(req, res, next) {

    if (!req.session.isAdmin) {
        return res.status(401).json({
            message: "Please login as admin"
        });
    }

    next();
}

// ==============================
// TEST API
// ==============================

app.get("/api/test", (req, res) => {

    res.json({
        message: "Backend working!"
    });

});

// ==============================
// CUSTOMER BOOKING
// ==============================

app.post("/api/bookings", (req, res) => {

    const {
        customerName,
        phoneNumber,
        date,
        time,
        service
    } = req.body;

    if (!customerName || !phoneNumber || !date || !time || !service) {
        return res.status(400).json({
            message: "All fields are required"
        });
    }

    // Check duplicate booking
    db.get(
        `SELECT id FROM bookings
         WHERE date = ?
         AND time = ?
         AND status != 'Cancelled'`,
        [date, time],

        (err, existingBooking) => {

            if (err) {
                return res.status(500).json({
                    message: "Database error"
                });
            }

            if (existingBooking) {
                return res.status(409).json({
                    message: "This time slot is already booked. Please choose another time."
                });
            }

            // Insert booking
            db.run(
                `INSERT INTO bookings
                (customerName, phoneNumber, date, time, service)
                VALUES (?, ?, ?, ?, ?)`,

                [customerName, phoneNumber, date, time, service],

                function(err) {

                    if (err) {
                        return res.status(500).json({
                            message: "Database error"
                        });
                    }

                    res.json({
                        message: "Booking successful",
                        bookingId: this.lastID
                    });

                }
            );

        }
    );

});

// ==============================
// ADMIN LOGIN
// ==============================

app.post("/api/admin/login", (req, res) => {

    const { username, password } = req.body;

    if (
        !process.env.ADMIN_USERNAME ||
        !process.env.ADMIN_PASSWORD ||
        username !== process.env.ADMIN_USERNAME ||
        password !== process.env.ADMIN_PASSWORD
    ) {
        return res.status(401).json({
            message: "Invalid username or password"
        });
    }

    req.session.regenerate((err) => {

        if (err) {
            return res.status(500).json({
                message: "Login failed"
            });
        }

        req.session.isAdmin = true;

        res.json({
            message: "Login successful"
        });

    });

});

// ==============================
// GET ALL BOOKINGS
// ==============================

app.get("/api/bookings", requireAdmin, (req, res) => {

    db.all(
        "SELECT * FROM bookings ORDER BY id DESC",
        [],
        (err, rows) => {

            if (err) {
                return res.status(500).json({
                    message: "Unable to get bookings"
                });
            }

            res.json(rows);

        }
    );

});

// ==============================
// DELETE BOOKING
// ==============================

app.delete("/api/bookings/:id", requireAdmin, (req, res) => {

    const id = req.params.id;

    db.run(
        "DELETE FROM bookings WHERE id = ?",
        [id],

        function(err) {

            if (err) {
                return res.status(500).json({
                    message: "Delete failed"
                });
            }

            if (this.changes === 0) {
                return res.status(404).json({
                    message: "Booking not found"
                });
            }

            res.json({
                message: "Booking deleted successfully!"
            });

        }
    );

});

// ==============================
// UPDATE BOOKING
// ==============================

app.put("/api/bookings/:id", requireAdmin, (req, res) => {

    const { date, time, service } = req.body;
    const id = req.params.id;

    if (!date || !time || !service) {
        return res.status(400).json({
            message: "All fields are required"
        });
    }

    db.run(
        `UPDATE bookings
         SET date = ?, time = ?, service = ?
         WHERE id = ?`,

        [date, time, service, id],

        function(err) {

            if (err) {
                return res.status(500).json({
                    message: "Update failed"
                });
            }

            if (this.changes === 0) {
                return res.status(404).json({
                    message: "Booking not found"
                });
            }

            res.json({
                message: "Booking updated successfully!"
            });

        }
    );

});

// ==============================
// UPDATE BOOKING STATUS
// ==============================

app.put("/api/bookings/:id/status", requireAdmin, (req, res) => {

    const { status } = req.body;
    const id = req.params.id;

    const allowedStatuses = [
        "Pending",
        "Confirmed",
        "Completed",
        "Cancelled"
    ];

    if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
            message: "Invalid booking status"
        });
    }

    db.run(
        "UPDATE bookings SET status = ? WHERE id = ?",
        [status, id],

        function(err) {

            if (err) {
                return res.status(500).json({
                    message: "Status update failed"
                });
            }

            if (this.changes === 0) {
                return res.status(404).json({
                    message: "Booking not found"
                });
            }

            res.json({
                message: "Status updated successfully!"
            });

        }
    );

});

// ==============================
// ADMIN LOGOUT
// ==============================

app.post("/api/admin/logout", (req, res) => {

    req.session.destroy((err) => {

        if (err) {
            return res.status(500).json({
                message: "Logout failed"
            });
        }

        res.clearCookie("connect.sid");

        res.json({
            message: "Logout successful"
        });

    });

});

// ==============================
// START SERVER
// ==============================

app.listen(PORT, "0.0.0.0", () => {

    console.log(`Server running on port ${PORT}`);

});