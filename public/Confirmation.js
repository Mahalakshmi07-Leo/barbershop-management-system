const booking = JSON.parse(
    sessionStorage.getItem("bookingDetails")
);

if (booking) {
    document.getElementById("bookingId").textContent = booking.bookingId;
    document.getElementById("customerName").textContent = booking.customerName;
    document.getElementById("service").textContent = booking.service;
    document.getElementById("date").textContent = booking.date;
    document.getElementById("time").textContent = booking.time;
} else {
    document.querySelector(".confirmation-card").textContent =
        "No booking details found. Please make a booking.";
}