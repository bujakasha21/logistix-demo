from datetime import date, timedelta

# A fixed date turns into the past and the API refuses it
TOMORROW = (date.today() + timedelta(days=1)).isoformat()


def test_profile_missing_until_role_is_chosen(client, headers):
    assert client.get("/me/profile", headers=headers).status_code == 404


def test_choose_role_customer(client, headers):
    response = client.post("/me/role", json={"role": "customer"}, headers=headers)
    assert response.status_code == 201
    assert response.json()["role"] == "customer"
    assert client.get("/me/profile", headers=headers).json()["role"] == "customer"


def test_role_can_be_chosen_only_once(client, headers):
    client.post("/me/role", json={"role": "customer"}, headers=headers)
    assert client.post("/me/role", json={"role": "carrier"}, headers=headers).status_code == 409


def test_update_profile(client, headers):
    client.post("/me/role", json={"role": "carrier"}, headers=headers)
    response = client.patch("/me/profile", json={"phone": "061 111 222", "city": "Tuzla"}, headers=headers)
    assert response.status_code == 200
    assert response.json()["city"] == "Tuzla"


def test_only_customers_create_requests(client, headers):
    client.post("/me/role", json={"role": "carrier"}, headers=headers)
    body = {
        "category": "moving",
        "cargo": "Dvosoban stan",
        "pickup_city": "Tuzla",
        "dropoff_city": "Sarajevo",
        "transport_date": TOMORROW,
    }
    assert client.post("/requests", json=body, headers=headers).status_code == 403


def test_customer_creates_and_lists_requests(client, headers):
    client.post("/me/role", json={"role": "customer"}, headers=headers)
    body = {
        "category": "furniture",
        "cargo": "Kauč i ormar",
        "pickup_city": "Mostar",
        "dropoff_city": "Zenica",
        "transport_date": TOMORROW,
    }
    created = client.post("/requests", json=body, headers=headers)
    assert created.status_code == 201
    assert created.json()["status"] == "open"
    mine = client.get("/requests/mine", headers=headers).json()
    assert [r["pickup_city"] for r in mine] == ["Mostar"]


def test_public_stats_need_no_login(client):
    response = client.get("/stats/public")
    assert response.status_code == 200
    assert set(response.json()) == {"carriers", "completed_jobs", "cities"}
