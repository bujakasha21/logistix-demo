"""The day before and the day after an agreed transport: both sides hear about it once."""

from datetime import date, timedelta

import pytest

from app.models import Offer

from tests.test_carrier_public import uid
from tests.test_notifications import bell
from tests.test_reviews import GOOD, agreed_job


def reminders(client, headers) -> list[dict]:
    return [n for n in bell(client, headers)["items"] if n["kind"] in ("tomorrow", "rate_job")]


def run(client):
    assert client.get("/cron/reminders").status_code == 204


@pytest.mark.parametrize("days_ago, kind", [(-1, "tomorrow"), (1, "rate_job")])
def test_both_sides_are_reminded_once(client, db, outbox, days_ago, kind):
    customer, headers, _, offer_id = agreed_job(client, db, days_ago=days_ago)
    outbox.clear()
    run(client)
    run(client)
    for side in (customer, headers):
        [reminder] = reminders(client, side)
        assert reminder["kind"] == kind and str(offer_id) in reminder["link"]
        assert [to for to, _ in outbox].count(f"{uid(side)}@test.ba") == 1


def test_no_reminder_on_the_day_long_after_or_when_rated(client, db):
    customer, headers, _, offer_id = agreed_job(client, db, days_ago=0)
    run(client)
    db.get(Offer, offer_id).agreed_date = date.today() - timedelta(days=30)
    db.flush()
    run(client)
    assert reminders(client, customer) == []

    db.get(Offer, offer_id).agreed_date = date.today() - timedelta(days=1)
    db.flush()
    client.post(f"/offers/{offer_id}/review", json=GOOD, headers=customer)
    run(client)
    assert reminders(client, customer) == [] and len(reminders(client, headers)) == 1
