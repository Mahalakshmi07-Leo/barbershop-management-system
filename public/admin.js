let allBookings = [];

// ==============================
// LOAD ALL BOOKINGS
// ==============================

async function loadBookings() {
    try {
        const response = await fetch("/api/bookings");

        if (!response.ok) {
            throw new Error("Unable to load bookings. Please login again.");
        }

        allBookings = await response.json();

        // Dashboard Counts
        document.getElementById("totalBookings").textContent =
            allBookings.length;

        document.getElementById("pendingBookings").textContent =
            allBookings.filter(b => b.status === "Pending").length;

        document.getElementById("confirmedBookings").textContent =
            allBookings.filter(b => b.status === "Confirmed").length;

        document.getElementById("completedBookings").textContent =
            allBookings.filter(b => b.status === "Completed").length;

        document.getElementById("cancelledBookings").textContent =
            allBookings.filter(b => b.status === "Cancelled").length;

        // Statistics
        showServiceStats();
        showMonthlyStats();

        // Apply current search and filter
        filterBookings();

    } catch (error) {
        console.error("Error loading bookings:", error);
    }
}


// ==============================
// SERVICE STATISTICS
// ==============================

function showServiceStats() {
    const stats = {};

    allBookings.forEach(booking => {
        const service = booking.service;
        stats[service] = (stats[service] || 0) + 1;
    });

    const container = document.getElementById("serviceStats");

    if (!container) return;

    const total = allBookings.length;

    if (total === 0) {
        container.innerHTML = "<p>No bookings available</p>";
        return;
    }

    container.innerHTML = Object.entries(stats)
        .map(([service, count]) => {

            const percentage = ((count / total) * 100).toFixed(1);

            return `
                <div class="service-stat-card">

                    <div class="stat-heading">
                        <h3>${service}</h3>
                        <strong>${percentage}%</strong>
                    </div>

                    <p>${count} Bookings</p>

                    <div class="progress-bar">
                        <div class="progress-fill"
                             style="width: ${percentage}%">
                        </div>
                    </div>

                </div>
            `;
        }).join("");
}


// ==============================
// MONTHLY BOOKING BAR CHART
// ==============================

function showMonthlyStats() {
    const monthly = {};

    allBookings.forEach(booking => {

        const month = booking.date.substring(0, 7);

        monthly[month] = (monthly[month] || 0) + 1;

    });

    const container = document.getElementById("monthlyStats");

    if (!container) return;

    if (Object.keys(monthly).length === 0) {
        container.innerHTML = "<p>No bookings available</p>";
        return;
    }

    const sortedMonths = Object.entries(monthly)
        .sort((a, b) => a[0].localeCompare(b[0]));

    const maxBookings = Math.max(
        ...sortedMonths.map(item => item[1])
    );

    container.innerHTML = `
        <div class="monthly-chart">

            ${sortedMonths.map(([month, count]) => {

                const height = (count / maxBookings) * 180;

                return `
                    <div class="chart-column">

                        <strong>${count}</strong>

                        <div class="chart-bar"
                             style="height: ${height}px">
                        </div>

                        <span>${month}</span>

                    </div>
                `;

            }).join("")}

        </div>
    `;
}


// ==============================
// DISPLAY ALL BOOKINGS
// ==============================

function displayBookings(bookings) {

    const bookingList = document.getElementById("bookingList");

    bookingList.innerHTML = "";

    if (bookings.length === 0) {
        bookingList.innerHTML = `
            <tr>
                <td colspan="8">No bookings found</td>
            </tr>
        `;
        return;
    }

    bookings.forEach(booking => {

        const row = document.createElement("tr");

        const statusClass = booking.status.toLowerCase();

        row.innerHTML = `
            <td>${booking.id}</td>

            <td>${booking.customerName}</td>

            <td>${booking.phoneNumber}</td>

            <td>${booking.date}</td>

            <td>${booking.time}</td>

            <td>${booking.service}</td>

            <td>
                <span class="status-badge ${statusClass}">
                    ${booking.status}
                </span>

                <br>

                <select onchange="updateStatus(${booking.id}, this.value)">

                    <option value="Pending"
                        ${booking.status === "Pending" ? "selected" : ""}>
                        Pending
                    </option>

                    <option value="Confirmed"
                        ${booking.status === "Confirmed" ? "selected" : ""}>
                        Confirmed
                    </option>

                    <option value="Completed"
                        ${booking.status === "Completed" ? "selected" : ""}>
                        Completed
                    </option>

                    <option value="Cancelled"
                        ${booking.status === "Cancelled" ? "selected" : ""}>
                        Cancelled
                    </option>

                </select>
            </td>

            <td>
                <button onclick="editBooking(${booking.id})">
                    Edit
                </button>

                <button onclick="deleteBooking(${booking.id})">
                    Delete
                </button>
            </td>
        `;

        bookingList.appendChild(row);

    });
}


// ==============================
// SEARCH AND FILTER
// ==============================

function filterBookings() {

    const searchInput = document.getElementById("searchInput");
    const statusFilter = document.getElementById("statusFilter");

    if (!searchInput || !statusFilter) return;

    const searchText = searchInput.value.toLowerCase();

    const selectedStatus = statusFilter.value;

    const filteredBookings = allBookings.filter(booking => {

        const matchesName = String(booking.customerName || "")
            .toLowerCase()
            .includes(searchText);

        const matchesPhone = String(booking.phoneNumber || "")
            .includes(searchText);

        const matchesStatus =
            selectedStatus === "All" ||
            booking.status === selectedStatus;

        return (matchesName || matchesPhone) && matchesStatus;

    });

    displayBookings(filteredBookings);
}


// ==============================
// DELETE BOOKING
// ==============================

async function deleteBooking(id) {

    if (!confirm("Are you sure you want to delete this booking?")) {
        return;
    }

    try {

        const response = await fetch(`/api/bookings/${id}`, {
            method: "DELETE"
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Delete failed");
        }

        alert(result.message);

        await loadBookings();

    } catch (error) {

        alert(error.message || "Unable to delete booking");

    }
}


// ==============================
// EDIT BOOKING
// ==============================

async function editBooking(id) {

    const date = prompt("Enter new date (YYYY-MM-DD):");

    if (!date) return;

    const today = new Date().toISOString().split("T")[0];

    if (date < today) {
        alert("Please select a future date");
        return;
    }

    const time = prompt("Enter new time (HH:MM):");

    if (!time) return;

    const service = prompt("Enter new service:");

    if (!service) return;

    try {

        const response = await fetch(`/api/bookings/${id}`, {
            method: "PUT",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                date,
                time,
                service
            })
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Update failed");
        }

        alert(result.message);

        await loadBookings();

    } catch (error) {

        alert(error.message || "Unable to edit booking");

    }
}


// ==============================
// UPDATE BOOKING STATUS
// ==============================

async function updateStatus(id, status) {

    try {

        const response = await fetch(`/api/bookings/${id}/status`, {

            method: "PUT",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({ status })

        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Status update failed");
        }

        alert(result.message);

        await loadBookings();

    } catch (error) {

        alert(error.message || "Unable to update status");

    }
}


// ==============================
// EXPORT BOOKINGS TO CSV
// ==============================

function exportBookings() {

    if (allBookings.length === 0) {
        alert("No bookings available");
        return;
    }

    const headers = [
        "ID",
        "Customer Name",
        "Phone",
        "Date",
        "Time",
        "Service",
        "Status"
    ];

    const rows = allBookings.map(b => [
        b.id,
        b.customerName,
        b.phoneNumber,
        b.date,
        b.time,
        b.service,
        b.status
    ]);

    const csv = [
        headers,
        ...rows
    ].map(row =>

        row.map(value =>
            `"${String(value ?? "").replace(/"/g, '""')}"`
        ).join(",")

    ).join("\n");

    const blob = new Blob(["\uFEFF" + csv], {
        type: "text/csv;charset=utf-8;"
    });

    const link = document.createElement("a");

    const url = URL.createObjectURL(blob);

    link.href = url;

    link.download = "barbershop-bookings.csv";

    link.click();

    URL.revokeObjectURL(url);
}


// ==============================
// ADMIN LOGOUT
// ==============================

async function logoutAdmin() {

    try {

        const response = await fetch("/api/admin/logout", {
            method: "POST"
        });

        if (response.ok) {

            sessionStorage.removeItem("adminLoggedIn");

            window.location.href = "login.html";

        } else {

            alert("Logout failed");

        }

    } catch (error) {

        alert("Error during logout");

    }
}


// ==============================
// START APPLICATION
// ==============================

loadBookings();


// Auto Refresh Every 10 Seconds

setInterval(() => {

    loadBookings();

}, 10000);