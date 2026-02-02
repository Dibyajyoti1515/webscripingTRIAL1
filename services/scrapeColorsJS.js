const puppeteer = require("puppeteer");
const { getBrowser } = require("../utils/browserManager");


async function scrapeColors(searchTerm) {
    const browser = await getBrowser();
    const page = await browser.newPage();

    await page.setRequestInterception(true);

    page.on("request", req => {
        const type = req.resourceType();

        if (["image", "media", "font"].includes(type)) {
            req.abort();
        } else {
            req.continue();
        }
    });

    const url = `https://www.amazon.in/s?k=${searchTerm.replace(/\s+/g, "+")}`;
    console.log(url)
    await page.goto(url, { waitUntil: "domcontentloaded" });


    await page.waitForSelector('a[title]', { timeout: 10000 });

    const colors = await page.evaluate(() => {
        const result = {};

        const container = document.querySelector(".sf-left-nav-reflow");
        if (!container) return result;

        const colorLinks = Array.from(
            container.querySelectorAll('a[title]')
        ).filter(a => {
            const title = a.getAttribute("title")?.toLowerCase();
            return (
                title &&
                ["black", "blue", "red", "yellow", "white", "green", "pink", "purple"]
                    .some(color => title.includes(color))
            );
        });

        colorLinks.forEach(link => {
            const color = link.getAttribute("title").toLocaleLowerCase();
            const href = link.getAttribute("href");
            if (color && href) {
                result[color] = href;
            }
        });

        return result;
    });

    if (Array.isArray(colors) && colors.length === 0) {
        colors.push({
            color: null,
            url: url
        });
    }

    if (page && !page.isClosed()) {
        await page.close();
        console.log("Page closed");
    }

    console.log(colors);
    return colors;
}

module.exports = { scrapeColors };
