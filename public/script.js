const bookingForm = document.getElementById("bookingForm");

bookingForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const inputs = bookingForm.querySelectorAll("input");
const today = new Date().toISOString().split("T")[0];

inputs[2].setAttribute("min", today);
const customerName = inputs[0].value.trim();

if (!/^[a-zA-Z ]+$/.test(customerName)) {
    alert("Please enter a valid customer name");
    return;
}  
const phoneNumber = inputs[1].value;

if (!/^[0-9]{10}$/.test(phoneNumber)) {
    alert("Please enter a valid 10-digit phone number");
    return;
} 
const bookingData = {
        customerName: inputs[0].value,
        phoneNumber: inputs[1].value,
        date: inputs[2].value,
        time: inputs[3].value,
        service: bookingForm.querySelector("select").value
    };

    try {
        const response = await fetch(
            "http://localhost:3000/api/bookings",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(bookingData)
            }
        );

        const result = await response.json();

        if (!response.ok) {
            alert(result.message);
            return;
        }

      sessionStorage.setItem("bookingDetails", JSON.stringify({
    bookingId: result.bookingId,
    ...bookingData
}));

window.location.href = "confirmation.html";

    } catch (error) {
        console.error("Booking Error:", error);
        alert("Error: " + error.message);
    }
});