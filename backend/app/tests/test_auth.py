from __future__ import annotations


def test_email_register_login_logout_flow(client):
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": "Alice@Example.com", "password": "StrongPassword123!", "display_name": "Alice"},
    )
    assert reg.status_code == 201
    data = reg.json()
    token = data["access_token"]
    assert token.startswith("lr_")
    assert data["user"]["email"] == "alice@example.com"
    assert data["user"]["is_guest"] is False

    # Duplicate email blocked
    dup = client.post(
        "/api/v1/auth/register",
        json={"email": "alice@example.com", "password": "AnotherPassword123!"},
    )
    assert dup.status_code == 409

    # Wrong password rejected
    bad_login = client.post(
        "/api/v1/auth/login",
        json={"email": "alice@example.com", "password": "WrongPassword!"},
    )
    assert bad_login.status_code == 401

    # Valid login succeeds
    good_login = client.post(
        "/api/v1/auth/login",
        json={"email": "alice@example.com", "password": "StrongPassword123!"},
    )
    assert good_login.status_code == 200
    login_token = good_login.json()["access_token"]

    # /me returns profile with Bearer token
    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {login_token}"})
    assert me.status_code == 200
    assert me.json()["email"] == "alice@example.com"

    # Link a phone number to the email account
    linked = client.patch(
        "/api/v1/auth/me/contact",
        json={"phone": "+919876543210"},
        headers={"Authorization": f"Bearer {login_token}"},
    )
    assert linked.status_code == 200
    assert linked.json()["phone"] == "+919876543210"

    # Can now sign in using the linked phone number AND same password!
    phone_login = client.post(
        "/api/v1/auth/login",
        json={"phone": "+91 98765 43210", "password": "StrongPassword123!"},
    )
    assert phone_login.status_code == 200
    assert phone_login.json()["user"]["email"] == "alice@example.com"

    # Logout revokes token
    logout = client.post("/api/v1/auth/logout", headers={"Authorization": f"Bearer {login_token}"})
    assert logout.status_code == 204
    revoked = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {login_token}"})
    assert revoked.status_code == 401


def test_phone_register_login_and_isolation(client):
    reg = client.post(
        "/api/v1/auth/register",
        json={"phone": "+919123456789", "password": "PhonePassword123!"},
    )
    assert reg.status_code == 201
    phone_token = reg.json()["access_token"]
    assert reg.json()["user"]["phone"] == "+919123456789"

    # Create a scan as phone user
    scan_resp = client.post(
        "/api/v1/scans",
        json={"product_name_hint": "Phone User Biscuits"},
        headers={"Authorization": f"Bearer {phone_token}"},
    )
    assert scan_resp.status_code == 201
    scan_id = scan_resp.json()["id"]

    # Guest user gets a separate token and CANNOT access phone user's scan
    guest_resp = client.post("/api/v1/auth/guest")
    assert guest_resp.status_code == 200
    guest_token = guest_resp.json()["access_token"]
    assert guest_resp.json()["user"]["is_guest"] is True

    forbidden = client.get(
        f"/api/v1/scans/{scan_id}",
        headers={"Authorization": f"Bearer {guest_token}"},
    )
    assert forbidden.status_code == 404


def test_register_requires_email_or_phone(client):
    resp = client.post("/api/v1/auth/register", json={"password": "StrongPassword123!"})
    assert resp.status_code == 400


def test_email_and_phone_otp_login_and_replay_protection(client):
    # Send email OTP
    send_resp = client.post(
        "/api/v1/auth/otp/send",
        json={"email": "otpuser@example.com", "purpose": "login"},
    )
    assert send_resp.status_code == 200
    body = send_resp.json()
    assert body["channel"] == "email"
    assert body["delivery_mode"] == "dev_preview"
    code = body["dev_preview_code"]
    assert code and len(code) == 6

    # Immediate resend is blocked by cooldown
    cooldown_resp = client.post(
        "/api/v1/auth/otp/send",
        json={"email": "otpuser@example.com", "purpose": "login"},
    )
    assert cooldown_resp.status_code == 429

    # Wrong code fails with 401
    wrong_resp = client.post(
        "/api/v1/auth/otp/verify",
        json={"email": "otpuser@example.com", "code": "000000" if code != "000000" else "999999", "purpose": "login"},
    )
    assert wrong_resp.status_code == 401

    # Valid code verifies and issues session token with email_verified=True
    ok_resp = client.post(
        "/api/v1/auth/otp/verify",
        json={"email": "otpuser@example.com", "code": code, "purpose": "login"},
    )
    assert ok_resp.status_code == 200
    ok_body = ok_resp.json()
    assert ok_body["verified"] is True
    assert ok_body["user"]["email_verified"] is True
    token = ok_body["access_token"]
    assert token and token.startswith("lr_")

    # Replay of already-used code fails
    replay = client.post(
        "/api/v1/auth/otp/verify",
        json={"email": "otpuser@example.com", "code": code, "purpose": "login"},
    )
    assert replay.status_code == 400

    # Verify linked phone number via verify_contact OTP
    phone_send = client.post(
        "/api/v1/auth/otp/send",
        json={"phone": "+919988776655", "purpose": "verify_contact"},
    )
    assert phone_send.status_code == 200
    phone_code = phone_send.json()["dev_preview_code"]

    phone_verify = client.post(
        "/api/v1/auth/otp/verify",
        json={"phone": "+919988776655", "code": phone_code, "purpose": "verify_contact"},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert phone_verify.status_code == 200
    assert phone_verify.json()["user"]["phone"] == "+919988776655"
    assert phone_verify.json()["user"]["phone_verified"] is True
    assert phone_verify.json()["user"]["email_verified"] is True


def test_otp_lockout_after_max_attempts(client):
    send_resp = client.post(
        "/api/v1/auth/otp/send",
        json={"phone": "+919000011111", "purpose": "login"},
    )
    assert send_resp.status_code == 200
    real_code = send_resp.json()["dev_preview_code"]
    wrong_code = "123456" if real_code != "123456" else "654321"

    for attempt in range(5):
        r = client.post(
            "/api/v1/auth/otp/verify",
            json={"phone": "+919000011111", "code": wrong_code, "purpose": "login"},
        )
        assert r.status_code == 401

    # Even the real code is now invalid because OTP was burned after 5 failed tries
    after = client.post(
        "/api/v1/auth/otp/verify",
        json={"phone": "+919000011111", "code": real_code, "purpose": "login"},
    )
    assert after.status_code == 400


def test_register_once_with_otp_and_secondary_phone_then_password_login(client):
    send_resp = client.post(
        "/api/v1/auth/otp/send",
        json={"email": "both@example.com", "purpose": "register"},
    )
    assert send_resp.status_code == 200
    code = send_resp.json()["dev_preview_code"]

    verify_resp = client.post(
        "/api/v1/auth/otp/verify",
        json={
            "email": "both@example.com",
            "secondary_phone": "+919777766666",
            "code": code,
            "purpose": "register",
            "display_name": "Ananya",
            "password": "MyPassword123!",
        },
    )
    assert verify_resp.status_code == 200
    user = verify_resp.json()["user"]
    assert user["email"] == "both@example.com"
    assert user["phone"] == "+919777766666"
    assert user["email_verified"] is True
    assert user["phone_verified"] is False

    # Future login with email + password works WITHOUT OTP
    email_login = client.post(
        "/api/v1/auth/login",
        json={"email": "both@example.com", "password": "MyPassword123!"},
    )
    assert email_login.status_code == 200

    # Future login with linked phone + password also works WITHOUT OTP
    phone_login = client.post(
        "/api/v1/auth/login",
        json={"phone": "+919777766666", "password": "MyPassword123!"},
    )
    assert phone_login.status_code == 200
