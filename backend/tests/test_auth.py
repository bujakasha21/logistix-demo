from tests.conftest import make_token


def test_without_token_is_401(client):
    assert client.get("/me/profile").status_code == 401


def test_garbage_token_is_401(client):
    response = client.get("/me/profile", headers={"Authorization": "Bearer not-a-jwt"})
    assert response.status_code == 401


def test_expired_token_is_401(client, user_id):
    token = make_token(user_id, exp=1)
    assert client.get("/me/profile", headers={"Authorization": f"Bearer {token}"}).status_code == 401


def test_wrong_audience_is_401(client, user_id):
    token = make_token(user_id, aud="https://evil.example")
    assert client.get("/me/profile", headers={"Authorization": f"Bearer {token}"}).status_code == 401
