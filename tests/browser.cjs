const { chromium } = require("playwright"),
  path = require("node:path"),
  fs = require("node:fs"),
  http = require("node:http");
const root = path.resolve(__dirname, "..");
const apps = fs.readdirSync(root).filter((x) => fs.existsSync(path.join(root, x, "web/index.html")));
(async () => {
  if (apps.length !== 12) throw Error("Expected twelve applications");
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
  try {
    for (const app of apps) {
      const issues = [];
      const dir = path.join(root, app, "web");
      const server = http.createServer((req, res) => {
        const name = new URL(req.url, "http://localhost").pathname;
        const file = path.join(dir, name === "/" ? "index.html" : name);
        if (
          !file.startsWith(dir + path.sep) ||
          !fs.statSync(file, { throwIfNoEntry: false })?.isFile()
        ) {
          res.writeHead(404);
          return res.end();
        }
        res.setHeader(
          "Content-Type",
          {
            ".mjs": "text/javascript",
            ".js": "text/javascript",
            ".css": "text/css",
            ".html": "text/html",
            ".svg": "image/svg+xml",
            ".png": "image/png",
            ".wasm": "application/wasm",
          }[path.extname(file)] || "application/octet-stream",
        );
        fs.createReadStream(file).pipe(res);
      });
      await new Promise((r) => server.listen(0, "127.0.0.1", r));
      const base = "http://127.0.0.1:" + server.address().port + "/";
      const page = await browser.newPage({ viewport: { width: 390, height: 810 } });
      page.setDefaultTimeout(8000);
      page.on("dialog", (d) => {
        issues.push(d.message());
        d.dismiss();
      });
      page.on("pageerror", (e) => issues.push(e.stack?.slice(0, 220) || e.message));
      page.on("response", (r) => {
        if (r.status() >= 400 && !r.url().endsWith("favicon.ico")) issues.push(r.url());
      });
      await page.route("**/*", (r) =>
        r.request().url().startsWith(base)
          ? r.continue()
          : (issues.push("External request"), r.abort()),
      );
      try {
        await page.goto(base);
        await page.waitForTimeout(330);
        const summary = (await page.locator("body").innerText()).replace(/\s+/g, " ");
        console.log(app);
        if (!summary.trim()) issues.push("blank");
        const click = (text) => page.getByText(text, { exact: true }).first().click();
        const select = (selector) => page.locator(selector).first();
        const visible = (selector) => select(selector).waitFor({ state: "visible" });
        const assert = require("node:assert/strict");
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2));
        switch (app) {
          case "garden":
            await click("开始今日探险");
            assert.notEqual((await page.locator("body").innerText()).replace(/\s+/g, " "), summary);
            break;
          case "prompts":
            await click("开始学习");
            await click("看案例对比");
            await visible("[data-action=quiz]");
            for (let j = 0; j < (await page.locator("[data-action=quiz]").count()); j++) {
              await select('[data-action=quiz][data-index="' + j + '"]').click();
              if (await page.getByText("开始写初稿", { exact: true }).isEnabled()) break;
            }
            await click("开始写初稿");
            await visible("textarea");
            break;
          case "practice":
            await click("开始练习");
            await click("下一步 · 看示范");
            await click("开始动手练");
            await visible("textarea");
            break;
          case "compass":
            await select("[data-action=background]:visible").click();
            await select("#localNotes").setInputFiles({
              name: "demo.md",
              mimeType: "text/markdown",
              buffer: Buffer.from("# 练习\n我想了解机器人抓取与图像识别的基础知识。"),
            });
            await page
              .getByText(/demo\.md/)
              .first()
              .waitFor();
            await page.reload();
            await select("#ask").fill("今天可以练习什么？");
            await select("#ask").press("Enter");
            break;
          case "studio":
            await click("记灵感");
            await select("#ideaForm [name=title]").fill("Demo 123");
            await click("收进灵感箱");
            await page.getByText("Demo 123").first().waitFor();
            await page.reload();
            await page.getByText("Demo 123").first().waitFor();
            await select("[data-arg=devices]:visible").click();
            await visible("[data-act=export]");
            break;
          case "english":
            await click("查看答案");
            await click("认识");
            await page.reload();
            assert.equal(await select("#badge").innerText(), "15 待复习");
            await click("口语练习");
            await click("记录练习");
            await page.getByText(/问路 · 1 次/).waitFor();
            break;
          case "quiet":
            await select("#sound").selectOption("rain");
            await click("开始练习");
            await click("暂停");
            await click("继续");
            await click("提前结束");
            await select("textarea").fill("Demo");
            await page.reload();
            await click("手记");
            assert.equal(await select("textarea").inputValue(), "Demo");
            break;
          case "events": {
            await click("录入");
            await select("[name=title]").fill("Demo <img>");
            await select("[name=city]").fill("City");
            await select("[name=start]").fill("2030-06-02T09:00");
            await click("添加活动");
            await click("收藏");
            await click("我的");
            await click("标记已报名");
            const download = page.waitForEvent("download");
            await click("导出日历");
            const doc = fs.readFileSync(await (await download).path(), "utf8");
            assert.ok(doc.includes("BEGIN:VALARM") && doc.includes("Demo <img>"));
            await page.reload();
            await click("我的");
            await click("取消收藏");
            break;
          }
          case "parallel":
            await select("[type=checkbox]").check();
            await click("专项练习");
            await select('[data-q="0"][data-n="1"]').click();
            await click("项目手记");
            await page.getByText(/已通过 1 /).waitFor();
            break;
          case "relax":
            for (const name of ["bloom", "mines", "sudoku"]) {
              await select("[data-id=" + name + "]").click();
              await visible(".puzzle-grid");
              await select("[data-move=new]").click();
              await click("小游戏");
            }
            await click("短篇");
            await select("summary").click();
            await select("[data-star]").click();
            await select('[data-tab="2"]').click();
            await visible("details");
            break;
          case "shaft":
            await click("开始下潜");
            await visible("canvas");
            await page.waitForTimeout(320);
            break;
          case "papers": {
            const pdf = await page.pdf();
            const selected = page.waitForEvent("filechooser");
            await click("打开本地 PDF");
            await (
              await selected
            ).setFiles({ name: "sample.pdf", mimeType: "application/pdf", buffer: pdf });
            await page.locator("canvas").first().waitFor({ timeout: 7500 });
            break;
          }
        }

        if (process.env.SHOTS)
          await page.screenshot({ path: path.join(process.env.SHOTS, app + ".png") });
      } catch (e) {
        issues.push(e.message.slice(0, 200));
      } finally {
        await page.close();
        server.close();
      }
      if (issues.length) {
        console.error(app, issues.slice(0, 4));
        process.exitCode = 1;
      }
    }
  } finally {
    await browser.close();
  }
})();
