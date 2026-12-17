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
    check("visit slot", call("POST", "/client/visits/slots", owner, {"propertyId": home, "startsAt": start, "durationMinutes": 30}))
    slots = check("visit slots", call("GET", "/client/visits/owner", owner)) or []
    free = [s for s in slots if s["status"] == "Open"]
    check("book a visit", call("POST", f"/client/visits/slots/{free[0]['id']}/book", seeker))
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

print("\nFAILED: " + ", ".join(failed) if failed else "\nALL FINE")
sys.exit(bool(failed))
