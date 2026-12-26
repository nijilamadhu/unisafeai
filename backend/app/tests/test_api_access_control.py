from __future__ import annotations

USER_A = {"X-Dev-User-Id": "11111111-1111-1111-1111-111111111111"}
USER_B = {"X-Dev-User-Id": "22222222-2222-2222-2222-222222222222"}


def test_health_endpoint(client):
    resp = client.get("/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["database"] == "ok"


def test_end_to_end_scan_and_access_control(client):
    # User A creates a scan
    create_resp = client.post(
        "/api/v1/scans",
        json={"product_name_hint": "Citrus Soda Test", "brand_hint": "Demo"},
        headers=USER_A,
    )
    assert create_resp.status_code == 201
    scan_id = create_resp.json()["id"]

    # User A saves corrected label text
    text_resp = client.patch(
        f"/api/v1/scans/{scan_id}/text",
        json={
            "corrected_text": (
                "CITRUS SODA TEST\n"
                "No Artificial Preservatives\n"
                "Ingredients: Carbonated water, Citric acid (E330), Preservative (INS 211), Mystery Flavour X.\n"
                "Nutrition per 100ml\n"
                "Serving size: 250 ml\n"
                "Energy: 42 kcal\n"
                "Total Sugars: 10 g\n"
                "Added Sugars: 10 g"
            )
        },
        headers=USER_A,
    )
    assert text_resp.status_code == 200
    assert text_resp.json()["status"] == "text_corrected"

    # User A runs analysis
    analyse_resp = client.post(f"/api/v1/scans/{scan_id}/analyse", headers=USER_A)
    assert analyse_resp.status_code == 200
    report = analyse_resp.json()
    assert report["status"] == "completed"
    assert len(report["matched_ingredients"]) >= 3
    assert any(u["raw_text"] == "Mystery Flavour X" for u in report["unknown_ingredients"])
    assert any(c["status"] == "Contradicted" for c in report["claims"])
    assert any(n["per_serving_amount"] == 25.0 for n in report["nutrition_facts"] if n["nutrient"] == "Total Sugars")
    assert report["ai_explanation"] is not None
    assert len(report["sources"]) >= 1

    # User B CANNOT read, update, analyse, view report, or delete User A's scan
    assert client.get(f"/api/v1/scans/{scan_id}", headers=USER_B).status_code == 404
    assert client.get(f"/api/v1/scans/{scan_id}/report", headers=USER_B).status_code == 404
    assert (
        client.patch(
            f"/api/v1/scans/{scan_id}/text",
            json={"corrected_text": "tampered"},
            headers=USER_B,
        ).status_code
        == 404
    )
    assert client.delete(f"/api/v1/scans/{scan_id}", headers=USER_B).status_code == 404

    # History isolation
    assert len(client.get("/api/v1/users/history", headers=USER_A).json()) == 1
    assert len(client.get("/api/v1/users/history", headers=USER_B).json()) == 0

    # User A deletes scan
    assert client.delete(f"/api/v1/scans/{scan_id}", headers=USER_A).status_code == 204
    assert client.get(f"/api/v1/scans/{scan_id}", headers=USER_A).status_code == 404


def test_ingredient_search_endpoint(client):
    resp = client.get("/api/v1/ingredients/search?q=E211")
    assert resp.status_code == 200
    items = resp.json()
    assert len(items) >= 1
    assert items[0]["canonical_name"] == "Sodium benzoate"
    assert len(items[0]["sources"]) >= 1
