async function ensureLoggedIn(browser) {
    const page = await browser.newPage();

    await page.goto("https://www.instagram.com/", {
        waitUntil: "networkidle2",
    });

    const isLoginPage = page.url().includes("/accounts/login");

    if (isLoginPage) {

        while (true) {
            await page.waitForTimeout(3000);
            const url = page.url();
            if (!url.includes("/accounts/login")) break;
        }

        console.log("Login detected. Session saved.");
    } else {
        console.log("Already logged in.");
    }

    await page.close();
}

module.exports = { ensureLoggedIn };