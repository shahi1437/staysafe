"""Uses a running API the way people do. First argument: 'old' or 'new'. Sample accounts of the test database only."""
import datetime
import json
import sys
import urllib.error
import urllib.request

BASE = "http://127.0.0.1:5080/api/v1"
failed = []


def call(method, path, token=None, body=None):
    request = urllib.request.Request(BASE + path, method=method, data=None if body is None else json.dumps(body).encode())
    request.add_header("Content-Type", "application/json")
    if token:
        request.add_header("Authorization", "Bearer " + token)
    try:
        with urllib.request.urlopen(request, timeout=60) as response:
            status, text = response.status, response.read().decode()
    except urllib.error.HTTPError as error:
        status, text = error.code, error.read().decode()
    try:
        parsed = json.loads(text) if text else None
    except ValueError:
        parsed = text[:300]
    return status, parsed


def upload(token, name, kind, content):
    """A file sent the way a browser sends it."""
    edge = "----stayspace"
    body = (f'--{edge}\r\nContent-Disposition: form-data; name="file"; filename="{name}"\r\nContent-Type: {kind}\r\n\r\n').encode() + content + f"\r\n--{edge}--\r\n".encode()
    request = urllib.request.Request(BASE + "/client/records/upload", method="POST", data=body)
    request.add_header("Content-Type", "multipart/form-data; boundary=" + edge)
    request.add_header("Authorization", "Bearer " + token)
    try:
        with urllib.request.urlopen(request, timeout=60) as response:
            return response.status, json.loads(response.read())
    except urllib.error.HTTPError as error:
        return error.code, error.read().decode()


def opens(path):
    try:
        with urllib.request.urlopen(BASE.replace("/api/v1", "") + path, timeout=30) as response:
            return response.status, response.headers.get("Content-Type")
    except urllib.error.HTTPError as error:
        return error.code, None


def check(name, result, want=200):
    status, parsed = result
    ok = status == want
    print(("ok   " if ok else "FAIL ") + name, status, "" if ok else str(parsed)[:400])
    if not ok:
        failed.append(name)
    return parsed.get("data") if isinstance(parsed, dict) and "data" in parsed else parsed


def login(email, password):
    data = check("login " + email, call("POST", "/client/auth/login", body={"email": email, "password": password})) or {}
    user = data.get("user") or data
    return data.get("token"), user.get("id") or user.get("userId")


owner, owner_id = login("karim@stayspace.com", "Owner@12345")
tenant, tenant_id = login("shahi@diu.edu.bd", "Tenant@12345")
seeker, seeker_id = login("tanvir@diu.edu.bd", "Seeker@12345")

# What worked before has to work after.
homes = check("owner's homes", call("GET", f"/client/properties/owner/{owner_id}", owner)) or []
for name, path, token in [
    ("health", "/health", None), ("tenant bookings", f"/client/bookings/tenant/{tenant_id}", tenant), ("owner bookings", f"/client/bookings/owner/{owner_id}", owner),
    ("tenant invoices", f"/client/billing/tenant/{tenant_id}/invoices", tenant), ("owner invoices", f"/client/billing/owner/{owner_id}/invoices", owner),
    ("tenant complaints", f"/client/complaints/tenant/{tenant_id}", tenant), ("owner complaints", f"/client/complaints/owner/{owner_id}", owner),
    ("safety", "/client/safety/status", tenant), ("owner visits", "/client/visits/owner", owner), ("my visits", "/client/visits/mine", seeker),
]:
    check(name, call("GET", path, token))
print("homes of the owner:", len(homes))

if sys.argv[1] == "new":
    home = homes[0]["id"]
    check("listing", call("GET", f"/client/properties/{home}"))
    check("listing without sign-in, home facts", call("GET", f"/client/home-life/facts/{home}"))

    asked = check("ask for a home", call("POST", "/client/market/requests", seeker, {"area": "Ashulia", "city": "Dhaka", "kind": "Seat", "forWhom": "Male", "maxRent": 5000, "moveInMonth": "2027-03", "note": "test"}))
    check("offer a home", call("POST", f"/client/market/requests/{asked}/offers", owner, {"propertyId": home, "message": "test"}))
    mine = check("my requests", call("GET", "/client/market/requests/mine", seeker)) or [{}]
    if len(mine[0].get("offers", [])) != 1:
        failed.append("offer not visible")
    check("all requests", call("GET", "/client/market/requests?area=ashulia"))
    check("free soon", call("GET", "/client/market/coming"))

    post = check("moving post", call("POST", "/client/market/moving-posts", seeker, {"kind": "Item", "title": "Fan", "area": "Mirpur", "price": 500}))
    check("interest", call("POST", f"/client/market/moving-posts/{post}/interest", tenant))
    check("moving posts", call("GET", "/client/market/moving-posts?kind=Item", tenant))
    check("save move plan", call("PUT", "/client/home-life/move-plan", seeker, {"moveDate": "2027-01-15", "doneTasks": ["notice"]}))
    check("read move plan", call("GET", "/client/home-life/move-plan", seeker))

    check("house rules", call("PUT", f"/client/home-life/homes/{home}/rules", owner, {"bachelors": "Yes", "guests": "No", "cooking": "Yes", "pets": "No", "smoking": "No", "gateClosesAt": "23:00", "note": ""}))
    check("notice", call("POST", f"/client/home-life/homes/{home}/notices", owner, {"title": "No water today", "body": "", "days": 1}))
    check("repair book", call("POST", f"/client/home-life/homes/{home}/log", owner, {"day": "2026-12-01", "title": "Motor repaired", "cost": 1200, "paidBy": "Owner"}))
    check("home board", call("GET", f"/client/home-life/homes/{home}", owner))
    check("stranger at the board", call("GET", f"/client/home-life/homes/{home}", seeker), 404)
    check("tenant's homes", call("GET", "/client/home-life/homes", tenant))
    link = check("family link", call("POST", "/client/home-life/family-link", tenant))
    check("family view", call("GET", f"/client/home-life/family/{link}"))

    start = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(days=2)).strftime("%Y-%m-%dT%H:%M:%SZ")
    check("visit slot", call("POST", "/client/visits", owner, {"propertyId": home, "startsAt": start, "durationMinutes": 30}))
    slots = check("visit slots", call("GET", "/client/visits/owner", owner)) or []
    free = [s for s in slots if s["status"] == "Open"]
    check("book a visit", call("POST", f"/client/visits/{free[0]['id']}/book", seeker))
    code = [v.get("meetCode") for v in check("visitor's code", call("GET", "/client/visits/mine", seeker)) or []]
    theirs = [v.get("meetCode") for v in check("owner's code", call("GET", "/client/visits/owner", owner)) or []]
    if not code or not code[0] or code[0] not in theirs:
        failed.append("door codes differ")

    mess = check("mess", call("POST", "/client/messes", seeker, {"name": "Test mess"}))
    book = check("mess month", call("GET", f"/client/messes/{mess}?month=2026-12", seeker)) or {}
    member = book.get("myMemberId")
    check("meals", call("PUT", f"/client/messes/{mess}/meals", seeker, {"memberId": member, "day": "2026-12-01", "meals": 2}))
    check("shopping", call("POST", f"/client/messes/{mess}/entries", seeker, {"memberId": member, "day": "2026-12-01", "kind": "Bazar", "amount": 300, "note": ""}))
    if (check("mess result", call("GET", f"/client/messes/{mess}?month=2026-12", seeker)) or {}).get("mealRate") != 150:
        failed.append("meal rate")

    check("rent by TrxID, owner's list", call("GET", "/client/manual-payments/owner", owner))
    check("tenancy invites", call("GET", "/client/listing-trust/tenancy-invites", seeker))
    check("report a listing", call("POST", "/client/listing-trust/report", seeker, {"propertyId": home, "reason": "Other", "details": "test"}))

    # Version 5
    check("map key, not for a tenant", call("GET", "/admin/map-key", tenant), 403)
    boss = check("login admin", call("POST", "/admin/auth/login", body={"email": "admin@stayspace.com", "password": "Admin@12345"})) or {}
    admin = boss.get("token") or boss.get("accessToken")
    if (check("map key, wrong one", call("PUT", "/admin/map-key", admin, {"key": "not-a-real-key"})) or {}).get("status") != "invalid":
        failed.append("the map service was not reached or a wrong key was accepted")
    check("name of a place on the map", call("GET", "/client/commute/places/at?lat=23.875&lng=90.3104"))
    check("a place abroad", call("GET", "/client/commute/places/at?lat=51&lng=0"), 400)
    if opens("/barikoi-key.txt")[0] != 404:
        failed.append("the key file can be read from outside")
    group = check("group", call("POST", "/client/together/groups", seeker, {"title": "Two near DIU", "area": "Ashulia", "city": "Dhaka", "forWhom": "Male", "size": 2, "maxShare": 5000, "moveInMonth": "2027-03"}))
    check("join", call("POST", f"/client/together/groups/{group}/join", tenant))
    check("choose a home", call("POST", f"/client/together/groups/{group}/home", seeker, {"propertyId": home}))
    if check("everybody agrees", call("POST", f"/client/together/groups/{group}/agree", tenant)) is not True:
        failed.append("group not sent")
    check("groups", call("GET", "/client/together/groups", seeker))

    lived = [h for h in check("where the tenant lives", call("GET", "/client/home-life/homes", tenant)) or [] if not h["isOwner"]]
    print("tenant's homes:", len(lived))
    if not lived:
        failed.append("the sample tenant has no home")
    else:
        own = lived[0]["id"]
        check("swap", call("POST", "/client/together/swaps", tenant, {"propertyId": own, "wantArea": "Mirpur", "note": ""}))
        check("swap of a stranger's home", call("POST", "/client/together/swaps", seeker, {"propertyId": own, "wantArea": "Mirpur", "note": ""}), 400)
        check("swaps", call("GET", "/client/together/swaps", tenant))
        check("what it is like", call("PUT", f"/client/records/homes/{own}/reality", tenant, {"water": 3, "power": 2, "rain": 1, "quiet": 3, "network": 2}))
        if (check("what it is like, public", call("GET", f"/client/records/homes/{own}/reality")) or {}).get("water") is not None:
            failed.append("one answer is shown")
        check("my answer", call("GET", f"/client/records/homes/{own}/reality/mine", tenant))

        png = bytes.fromhex("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000001e221bc330000000049454e44ae426082")
        photo = check("photo upload", upload(tenant, "room.png", "image/png", png))
        check("not a photo", upload(tenant, "room.png", "image/png", b"<html>hello</html>"), 400)
        check("handover photo", call("POST", f"/client/records/homes/{own}/photos", tenant, {"stage": "In", "room": "Bedroom", "url": photo}))
        check("typed path refused", call("POST", f"/client/records/homes/{own}/photos", tenant, {"stage": "In", "room": "Bedroom", "url": "/uploads/kyc/someone.png"}), 400)
        photos = check("photos for the tenant", call("GET", f"/client/records/homes/{own}/photos", tenant)) or [{}]
        check("photos for a stranger", call("GET", f"/client/records/homes/{own}/photos", seeker), 404)
        if opens(photos[0]["url"])[0] != 200 or opens(photos[0]["url"].split("?")[0])[0] != 404:
            failed.append("private photo link")

        mine = [h["id"] for h in homes]
        if own in mine:
            board = check("meter", call("GET", f"/client/records/homes/{own}/meter", owner)) or {}
            check("meter reading", call("POST", f"/client/records/homes/{own}/meter", owner, {"tenantId": tenant_id, "month": datetime.date.today().strftime("%Y-%m"), "previous": 100, "current": 150, "unitPrice": 8}))
            check("meter for the tenant", call("GET", f"/client/records/homes/{own}/meter", tenant))
        check("owner's year", call("GET", f"/client/records/money/{datetime.date.today().year}", owner))
        check("bills after the reading", call("GET", f"/client/billing/tenant/{tenant_id}/invoices", tenant))

    card = check("tenant card", call("POST", "/client/records/card", tenant))
    print(check("tenant card, public", call("GET", f"/client/records/card/{card}")))
    check("ask a buddy", call("POST", "/client/together/buddies", seeker, {"propertyId": home, "reward": 200, "note": ""}))
    board = check("buddy board", call("GET", "/client/together/buddies", tenant)) or {}
    buddy = board["requests"][0]["id"]
    if board.get("canHelp"):
        check("take it", call("POST", f"/client/together/buddies/{buddy}/take", tenant))
        check("bad video link", call("POST", f"/client/together/buddies/{buddy}/report", tenant, {"videoUrl": "https://example.com/x", "report": "Looks good"}), 400)
        check("report it", call("POST", f"/client/together/buddies/{buddy}/report", tenant, {"videoUrl": "https://youtu.be/abc", "report": "Looks good"}))
    else:
        check("unchecked buddy refused", call("POST", f"/client/together/buddies/{buddy}/take", tenant), 400)

    chat = (check("chat", call("POST", "/client/chat/conversations", seeker, {"propertyId": home, "initialMessage": "Hi"})) or {}).get("id")
    voice = check("voice upload", upload(seeker, "voice.webm", "audio/webm", bytes.fromhex("1a45dfa3") + b"0" * 200))
    sent = check("voice message", call("POST", f"/client/chat/conversations/{chat}/messages", seeker, {"body": "", "attachmentUrl": voice})) or {}
    if opens(sent.get("attachmentUrl") or "/x") != (200, "audio/webm"):
        failed.append("voice link")
    check("messages", call("GET", f"/client/chat/conversations/{chat}/messages", owner))

    check("shopping turn", call("PUT", f"/client/messes/{mess}/duty", seeker, {"day": "2026-12-05", "memberId": member}))
    check("meal closing time", call("PUT", f"/client/messes/{mess}/cutoff", seeker, {"hour": 10}))
    month = check("mess with turns", call("GET", f"/client/messes/{mess}?month=2026-12", seeker)) or {}
    if len(month.get("duties", [])) != 1 or month.get("mealCutoffHour") != 10:
        failed.append("mess turns")
    print("bachelor homes:", (check("bachelor filter", call("GET", "/client/search?bachelorsOk=true&pageSize=50")) or {}).get("totalCount"))

def emailed_code(email, purpose):
    """There is no mailbox here, so the code is found again from what the database keeps of it."""
    import hashlib, subprocess
    kept = subprocess.run(["psql", "-h", "127.0.0.1", "-U", "postgres", "-d", "stayspace", "-Atc",
                           f"select \"OtpHash\" from \"EmailOtpRecords\" where \"Email\"='{email}' and \"Purpose\" like '{purpose}%' and \"ConsumedAt\" is null order by \"CreatedAt\" desc limit 1",
                           "-c", f"select \"Purpose\" from \"EmailOtpRecords\" where \"Email\"='{email}' and \"Purpose\" like '{purpose}%' order by \"CreatedAt\" desc limit 1"],
                          capture_output=True, text=True).stdout.split()
    return next((str(n) for n in range(100000, 1000000) if hashlib.sha256(f"{email}|{kept[1]}|{n}|STAYSPACE_OTP_2026".encode()).hexdigest() == kept[0]), None)


if sys.argv[1] == "new":
    boss_mail, helper = "boss@example.com", {"email": "helper@example.com", "password": "helper-long-password"}
    change = {"currentPassword": "Admin@12345", "email": boss_mail, "newPassword": "a-long-test-password"}
    check("helper before the own email", call("POST", "/admin/team", admin, {"fullName": "Helper", **helper}), 400)
    check("code to the new email", call("POST", "/admin/security/login/code", admin, change))
    check("change without the code", call("PUT", "/admin/security/login", admin, change), 400)
    check("admin sign-in changed", call("PUT", "/admin/security/login", admin, {**change, "emailCode": emailed_code(boss_mail, "AdminEmailChange")}))
    check("earlier admin sign-in ended", call("GET", "/admin/security/login", admin), 401)
    check("old admin password refused", call("POST", "/admin/auth/login", body={"email": "admin@stayspace.com", "password": "Admin@12345"}), 400)
    __import__("time").sleep(61)  # sign-in pages answer twenty times a minute
    boss_login = {"email": boss_mail, "password": "a-long-test-password"}
    check("new admin sign-in without the code", call("POST", "/admin/auth/login", body=boss_login), 400)
    boss = (check("new admin sign-in", call("POST", "/admin/auth/login", body={**boss_login, "emailCode": emailed_code(boss_mail, "AdminSignIn")})) or {}).get("token")
    check("new admin sign-in works at once", call("GET", "/admin/security/login", boss))
    officer = {"email": "officer@example.com", "password": "officer-long-password"}
    check("new officer", call("POST", "/admin/police/officers", boss, {"fullName": "SI Test", "phone": "01700000009", "badgeNumber": "BP-9", "thanaName": "Savar", **officer}))
    check("officer without the code", call("POST", "/police/auth/login", body=officer), 400)
    badge = (check("officer with the code", call("POST", "/police/auth/login", body={**officer, "emailCode": emailed_code(officer["email"], "PoliceSignIn")})) or {}).get("token")
    check("officer's own page", call("GET", "/police/profile", badge))
    team = check("add a helper", call("POST", "/admin/team", boss, {"fullName": "Helper", **helper})) or [{}]
    check("helper without the code", call("POST", "/admin/auth/login", body=helper), 400)
    inside = (check("helper with the code", call("POST", "/admin/auth/login", body={**helper, "ownerCode": emailed_code(boss_mail, "Admin-")})) or {}).get("token")
    check("helper sees the panel", call("GET", "/admin/map-key", inside))
    seen = check("who signed in", call("GET", "/admin/sign-ins?pageSize=100", boss)) or {}
    came, refused = {r["email"] for r in seen.get("items", []) if r["success"]}, {r["email"] for r in seen.get("items", []) if not r["success"]}
    if not {"karim@stayspace.com", boss_mail, helper["email"]} <= came or "admin@stayspace.com" not in refused or helper["email"] in refused:
        failed.append("list of sign-ins")
    check("sign-in list, not for a tenant", call("GET", "/admin/sign-ins", tenant), 403)
    check("helper cannot add", call("GET", "/admin/team", inside), 400)
    check("helper cannot change the key", call("PUT", "/admin/map-key", inside, {"key": ""}), 400)
    check("remove the helper", call("DELETE", f"/admin/team/{team[0].get('id')}", boss))
    check("removed helper is out", call("GET", "/admin/map-key", inside), 401)

print("\nFAILED: " + ", ".join(failed) if failed else "\nALL FINE")
sys.exit(bool(failed))
