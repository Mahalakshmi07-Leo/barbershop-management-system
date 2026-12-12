const loginForm = document.getElementById("loginForm");

loginForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const username = document.getElementById("username").value;
    const password = document.getElementById("password").value;

    try {
        const response = await fetch("/api/admin/login", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ username, password })
        });

        const result = await response.json();

        if (response.ok) {
            sessionStorage.setItem("adminLoggedIn", "true");
            window.location.href = "admin.html";
        } else {
            document.getElementById("loginMessage").textContent =
                result.message;
        }

    } catch (error) {
        document.getElementById("loginMessage").textContent =
            "Login failed. Please try again.";
    }
});