"""Run with Python and Playwright (Chromium) while serving the repo on port 4173."""
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
URL = "http://127.0.0.1:4173/"


def check_contact(page):
    # Fulfill every submission locally. This test never contacts the form provider.
    requests = []
    def intercept(route):
        requests.append(route.request)
        route.fulfill(status=503 if len(requests) == 1 else 200,
                      headers={"Access-Control-Allow-Origin": "*"},
                      json={"ok": len(requests) > 1})

    page.route("https://formspree.io/**", intercept)
    page.goto(URL + "#contact")
    form = page.locator("#contactForm")
    expect(form).to_have_attribute("action", "https://formspree.io/f/mpwanawg")
    assert page.locator("#contact a").count() == 1
    expect(page.locator("#contact a")).to_have_attribute("href", "mailto:anushil7a@gmail.com")
    button = form.locator("button")
    button.click()
    assert not requests
    form.locator("[name=name]").fill("Test Visitor")
    form.locator("[name=_replyto]").fill("visitor@example.com")
    message = form.locator("textarea")
    message.fill("               ")
    button.click()
    assert not requests
    message.fill("Testing this form offline.")
    button.click()
    expect(page.locator("#formStatus")).to_contain_text("unconfirmed")
    expect(message).to_have_value("Testing this form offline.")
    assert b'_subject' not in requests[0].post_data_buffer
    form.locator("[name=_subject]").fill("Sample message")
    button.click()
    expect(page.locator("#formStatus")).to_contain_text("was sent")
    expect(message).to_have_value("")
    assert len(requests) == 2 and requests[1].method == "POST"
    for value in (b'Test Visitor', b'visitor@example.com', b'Sample message', b'Testing this form offline.'):
        assert value in requests[1].post_data_buffer


def check_sound(page):
    # Observe actual media playback, including the interrupted mix, without mocking play().
    page.add_init_script("""
      window.cues = [];
      window.Audio = class extends Audio {
        constructor(src) {
          super(src);
          this.addEventListener("playing", () => window.cues.push(this));
        }
      };
    """)
    page.goto(URL + "?device=mac")
    sound = page.get_by_role("button", name="Sound effects")
    expect(sound).to_have_attribute("aria-pressed", "true")
    assert page.evaluate("cues.length") == 0
    page.locator(".ball").click()
    page.wait_for_function("cues.some(clip => clip.src.endsWith('/kick.mp3'))")
    sound.click()
    expect(sound).to_have_attribute("aria-pressed", "false")
    assert page.evaluate("cues.every(clip => clip.paused)")
    page.reload()
    expect(sound).to_have_attribute("aria-pressed", "false")
    page.locator(".ball").click()
    expect(page.locator(".cracks")).to_have_css("opacity", "1")
    assert page.evaluate("cues.length") == 0
    page.keyboard.press("Escape")
    sound.press("Enter")
    expect(sound).to_have_attribute("aria-pressed", "true")
    for selector, cue in [(".prints", "photos"), (".duck", "duck"), (".mug", "mug"), (".laptop", "click")]:
        page.evaluate("cues.length = 0")
        page.locator(selector).click()
        page.wait_for_function("file => cues.some(clip => clip.src.endsWith(file))", arg=f"/{cue}.mp3")
        page.keyboard.press("Escape")
        expect(page.locator("header")).to_be_visible()
    page.emulate_media(reduced_motion="reduce")
    page.reload()
    page.locator(".ball").click()
    page.wait_for_function("cues.some(clip => clip.src.endsWith('/quick.mp3'))")
    page.keyboard.press("Escape")
    assert page.evaluate("cues.every(clip => clip.paused)")


def check_kick(page):
    ball = page.get_by_role("button", name="Kick the ball")
    dock = page.locator(".screen .dock")
    original_url = page.url
    ball.press("Enter")
    expect(ball).to_be_disabled()
    expect(dock).to_have_attribute("inert", "")
    expect(page.locator(".cracks")).to_have_css("opacity", "1")
    expect(page.locator(".restart")).to_have_css("opacity", "1")
    expect(page.locator(".startup")).to_have_css("opacity", "1")
    expect(ball).to_be_enabled(timeout=4000)
    expect(page.locator(".restart")).to_have_css("opacity", "0")
    expect(page.locator(".cracks")).to_have_css("opacity", "0")
    assert not dock.evaluate("el => el.inert")
    assert original_url == page.url
    ball.click()
    page.keyboard.press("Escape")
    expect(ball).to_be_enabled()
    expect(page.locator(".restart")).to_have_css("opacity", "0")


def check(page, width, height):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(URL)
    default = "phone" if width <= 640 and height >= width else "mac"
    expect(page.locator("body")).to_have_attribute("data-device", default)
    assert page.locator("header a").count() == 0
    for device in ("phone", "mac"):
        page.locator(f"[data-view={device}]").click()
        assert f"?device={device}" in page.url
        page.reload()
        expect(page.locator("body")).to_have_attribute("data-device", device)
        expect(page.locator(f"[data-view={device}]")).to_have_attribute("aria-pressed", "true")
        for label in ("LinkedIn", "GitHub"):
            app = page.locator(f'.dock a[aria-label="{label}"]')
            expect(app).to_be_visible()
            assert app.get_attribute("href") == page.locator(f'footer [aria-label="{label}"]').get_attribute("href")
        assert page.locator(".scene .screen").evaluate(
            "el => {const b=el.getBoundingClientRect();return b.left>=0 && b.right<=innerWidth && b.bottom<=innerHeight}"
        )
        if device == "phone":
            expect(page.locator(".prints")).to_be_hidden()
            expect(page.locator(".ball")).to_be_hidden()
        else:
            expect(page.locator(".ball")).to_be_visible()
    if width == 1440:
        page.emulate_media(reduced_motion="no-preference")
        page.reload()
        check_kick(page)
        page.emulate_media(reduced_motion="reduce")
    if width == 390:
        check_kick(page)
    # The device loop ends on Mac, where the two travel prints belong.
    page.locator(".prints").click()
    expect(page.locator("#prints-view")).to_be_visible()
    assert page.locator("#prints-view img").count() == 2
    page.keyboard.press("Escape")
    expect(page.locator("#prints-view")).to_be_hidden()
    page.locator(f"[data-view={default}]").click()
    if default == "phone":
        expect(page.locator(".prints")).to_be_hidden()
    page.locator(".laptop").focus()
    page.keyboard.press("Enter")
    expect(page.locator("#about")).to_be_visible()
    page.locator('.selected a[href="#roleflow"]').click()
    expect(page.locator("#roleflow article")).to_be_visible()
    assert page.locator("#projects details").count() == 3
    assert not page.locator("#response,#upload,#photos").count()
    for project in ("outfitgenie", "atlas"):
        page.locator(f"#{project} summary").click()
        expect(page.locator(f"#{project} article")).to_be_visible()
        assert page.locator("details[open]").count() == 1
    expect(page.locator("#outfitgenie a, #outfitgenie video")).to_have_count(0)
    expect(page.locator("#atlas article a")).to_have_attribute("href", "https://anushiladhikari.com/atlas/")
    expect(page.locator("#atlas article a")).to_be_visible()
    expect(page.locator("#period")).to_have_count(0)
    page.locator('.bar a[href="#work"]').click()
    expect(page.locator("#work")).to_be_visible()
    jobs = page.locator("#work details")
    assert jobs.count() == 7
    expect(page.locator("#work details[open]")).to_have_count(0)
    for job in jobs.all():
        job.locator("summary").press("Enter")
        expect(job.locator(".job")).to_be_visible()
        expect(page.locator("#work details[open]")).to_have_count(1)
        assert page.url.endswith("#work")
    page.locator('.bar a[href="#projects"]').click()
    expect(page.locator("#projects")).to_be_visible()
    expect(page.locator("#projects details[open]")).to_have_count(0)
    expect(page.locator("#work details[open]")).to_have_count(1)
    page.goto(URL + "#terminal")
    cmd = page.locator("#command")
    commands = page.locator(".commands")
    commands.get_by_text("whoami", exact=True).click()
    expect(page.locator(".log")).to_contain_text("Hi, I’m Anushil!")
    expect(page.locator(".log")).to_contain_text("At General Motors, I build tools")
    commands.get_by_text("projects", exact=True).click()
    topics = page.get_by_role("group", name="Browse projects")
    result = page.locator("#topic-result")
    expect(topics.get_by_role("button")).to_have_count(3)
    for name, key in [("RoleFlow", "roleflow"), ("OutfitGenie", "outfitgenie"), ("Atlas", "atlas")]:
        button = topics.get_by_role("button", name=name)
        button.click()
        expect(button).to_have_attribute("aria-pressed", "true")
        expect(topics.locator('[aria-pressed="true"]')).to_have_count(1)
        expect(result).to_have_text(page.locator(f"#{key} article p").first.text_content())
        assert page.url.endswith("#terminal")
    for text in ("project Resume Tailor", "projects tailor"):
        cmd.fill(text)
        cmd.press("Enter")
        expect(result).to_have_text(page.locator("#roleflow article p").first.text_content())
    cmd.fill("skills")
    cmd.press("Enter")
    expect(page.get_by_role("group", name="Browse skills")).to_be_visible()
    expect(page.locator(".topics button")).to_have_count(6)
    for topic in page.locator(".topics button").all():
        topic.click()
        key = topic.get_attribute("data-topic")
        expected = page.locator(f'#stack [data-topic="{key}"] + p').text_content()
        expect(page.locator("#topic-result")).to_have_text(expected)
    for text in ("skills databases", "skills db", "skills database"):
        cmd.fill(text)
        cmd.press("Enter")
        expect(page.locator("#topic-result")).to_have_text("SQL, PostgreSQL, Redis, SQLite")
    cmd.fill("clear")
    cmd.press("Enter")
    expect(page.locator(".topics")).to_be_hidden()
    expect(page.locator(".log")).to_be_empty()
    check_contact(page)
    expect(page.locator('aside a[href="port.pdf"]')).to_have_count(1)
    assert page.request.get(URL + "port.pdf").body() == (ROOT / "port.pdf").read_bytes()
    page.keyboard.press("Escape")
    expect(page.locator("header")).to_be_visible()
    assert not errors, errors


with sync_playwright() as playwright:
    browser = playwright.chromium.launch()
    for width, height in ((1440, 900), (390, 844), (320, 568), (844, 390), (768, 1024)):
        tab = browser.new_page(viewport={"width": width, "height": height}, reduced_motion="reduce")
        tab.set_default_timeout(4000)
        check(tab, width, height)
        tab.close()
        print(f"Passed at {width} × {height}", flush=True)
    audio_tab = browser.new_page(reduced_motion="no-preference")
    audio_tab.set_default_timeout(4000)
    check_sound(audio_tab)
    print("Passed sound playback and mute controls", flush=True)
    browser.close()
