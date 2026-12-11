"""Demo data for the local database: test customers with open requests across BiH, a few other
carriers, and a history of offers and jobs for one carrier so the dashboard has something to show.

    python -m scripts.seed_demo                       # history for mailtest26849@logistix.test
    python -m scripts.seed_demo --carrier you@x.ba    # history for another carrier account
    python -m scripts.seed_demo --remove              # delete everything this script made

Everything it makes hangs off users whose id starts with "demo-" (e-mails @logistix.test),
so --remove only has to delete those users; the rest goes with them (ON DELETE CASCADE).
Nobody can sign in as a demo user: they have no password.
"""

import argparse
from datetime import date, datetime, time, timedelta, timezone

from sqlalchemy import select, text

from app.db import SessionLocal
from app.models import (
    CarrierProfile,
    CarrierType,
    Offer,
    OfferStatus,
    Profile,
    RequestCategory,
    RequestStatus,
    Role,
    TransportRequest,
    Vehicle,
    VehicleType,
)

PREFIX = "demo-"

PLACES = {
    "Sarajevo": (43.8571, 18.4126),
    "Ilidža": (43.8306, 18.3077),
    "Istočno Sarajevo": (43.8024, 18.4288),
    "Pale": (43.8142, 18.5696),
    "Vogošća": (43.9018, 18.3433),
    "Hadžići": (43.8223, 18.2031),
    "Visoko": (43.9895, 18.1816),
    "Kiseljak": (43.9432, 18.0775),
    "Kakanj": (44.1286, 18.1184),
    "Zenica": (44.1998, 17.9093),
    "Travnik": (44.2259, 17.6662),
    "Konjic": (43.6544, 17.9607),
    "Mostar": (43.3436, 17.8077),
    "Goražde": (43.6684, 18.9759),
    "Foča": (43.5059, 18.7744),
    "Sokolac": (43.9372, 18.7994),
    "Tuzla": (44.5393, 18.6749),
    "Lukavac": (44.5344, 18.5325),
    "Zvornik": (44.3854, 19.1028),
    "Bijeljina": (44.7574, 19.2175),
    "Brčko": (44.8771, 18.8095),
    "Doboj": (44.7325, 18.085),
    "Banja Luka": (44.7722, 17.191),
}

# No phone numbers: a made-up number could belong to a real person
CUSTOMERS = [
    ("demo-amra", "Amra Hodžić"),
    ("demo-nikola", "Nikola Petrović"),
    ("demo-jasmin", "Jasmin Kovač"),
    ("demo-milica", "Milica Jovanović"),
]

OTHER_CARRIERS = [
    ("demo-prevoz-bosna", "Prevoz Bosna d.o.o.", CarrierType.COMPANY, "Zenica", 120, VehicleType.TRUCK, 7500),
    ("demo-selidbe-dino", "Selidbe Dino", CarrierType.INDIVIDUAL, "Sarajevo", 80, VehicleType.VAN, 1400),
    ("demo-trans-drina", "Trans Drina", CarrierType.COMPANY, "Zvornik", 150, VehicleType.TARP_TRUCK, 12000),
]

# (customer, category, from, to, cargo, days from today, extra days for a range)
OPEN = [
    ("demo-amra", RequestCategory.MOVING, "Sarajevo", "Pale", "Garsonjera, 3. sprat sa liftom: krevet, ormar, veš mašina i desetak kutija.", 4, 2),
    ("demo-nikola", RequestCategory.FURNITURE, "Ilidža", "Istočno Sarajevo", "Ugaona garnitura i trpezarijski sto sa šest stolica.", 2, 0),
    ("demo-jasmin", RequestCategory.CONSTRUCTION, "Visoko", "Sarajevo", "40 paketa crijepa i 20 vreća ljepila, utovar viljuškarom.", 6, 3),
    ("demo-milica", RequestCategory.APPLIANCES, "Pale", "Sokolac", "Frižider kombinovani i šporet, prizemlje.", 3, 0),
    ("demo-amra", RequestCategory.PALLETS, "Kakanj", "Istočno Sarajevo", "6 euro paleta robe, ukupno oko 2.400 kg.", 8, 0),
    ("demo-jasmin", RequestCategory.MOVING, "Sarajevo", "Mostar", "Dvosoban stan, 4. sprat bez lifta. Treba i nošenje.", 10, 4),
    ("demo-nikola", RequestCategory.VEHICLE, "Goražde", "Sarajevo", "Neispravan Golf 5, treba auto-prikolica.", 5, 1),
    ("demo-milica", RequestCategory.WASTE, "Vogošća", "Hadžići", "Odvoz šuta nakon renoviranja kupatila, oko 3 m³.", 1, 2),
    ("demo-amra", RequestCategory.FURNITURE, "Tuzla", "Zvornik", "Spavaća soba komplet, rastavljena.", 7, 0),
    ("demo-nikola", RequestCategory.PALLETS, "Bijeljina", "Brčko", "4 palete flaširane vode.", 9, 0),
    # Starts near where Sarajevo -> Mostar ends: a way back for a Sarajevo carrier
    ("demo-milica", RequestCategory.MOVING, "Mostar", "Ilidža", "Jednosoban stan, prizemlje, oko 15 kutija i mašina za suđe.", 13, 3),
    ("demo-jasmin", RequestCategory.OTHER, "Foča", "Istočno Sarajevo", "Pčelinje košnice, 12 komada, prazne.", 11, 0),
]

# History for the chosen carrier: (from, to, category, days ago, price, status)
HISTORY = [
    ("Sarajevo", "Zenica", RequestCategory.MOVING, 150, 320, OfferStatus.ACCEPTED),
    ("Pale", "Sarajevo", RequestCategory.FURNITURE, 140, 90, OfferStatus.ACCEPTED),
    ("Sarajevo", "Tuzla", RequestCategory.PALLETS, 128, 380, OfferStatus.REJECTED),
    ("Istočno Sarajevo", "Konjic", RequestCategory.APPLIANCES, 115, 160, OfferStatus.ACCEPTED),
    ("Vogošća", "Kiseljak", RequestCategory.CONSTRUCTION, 101, 140, OfferStatus.ACCEPTED),
    ("Sarajevo", "Mostar", RequestCategory.MOVING, 96, 450, OfferStatus.REJECTED),
    ("Ilidža", "Visoko", RequestCategory.FURNITURE, 84, 120, OfferStatus.ACCEPTED),
    ("Sarajevo", "Goražde", RequestCategory.MOVING, 70, 290, OfferStatus.ACCEPTED),
    ("Hadžići", "Sarajevo", RequestCategory.WASTE, 58, 110, OfferStatus.REJECTED),
    ("Istočno Sarajevo", "Foča", RequestCategory.FURNITURE, 45, 230, OfferStatus.ACCEPTED),
    ("Sarajevo", "Travnik", RequestCategory.PALLETS, 33, 340, OfferStatus.ACCEPTED),
    ("Kakanj", "Sarajevo", RequestCategory.CONSTRUCTION, 21, 210, OfferStatus.REJECTED),
    ("Pale", "Istočno Sarajevo", RequestCategory.APPLIANCES, 12, 70, OfferStatus.ACCEPTED),
    ("Sarajevo", "Zenica", RequestCategory.MOVING, 6, 300, OfferStatus.ACCEPTED),
]


def add_user(db, user_id: str, name: str) -> None:
    db.execute(
        text(
            'INSERT INTO "user" (id, name, email, "emailVerified", "createdAt", "updatedAt") '
            "VALUES (:id, :name, :email, true, now(), now()) ON CONFLICT (id) DO NOTHING"
        ),
        {"id": user_id, "name": name, "email": f"{user_id}@logistix.test"},
    )


def request(customer: str, category, start: str, end: str, cargo: str, day: date, until: date | None, status: RequestStatus) -> TransportRequest:
    (plat, plng), (dlat, dlng) = PLACES[start], PLACES[end]
    return TransportRequest(
        customer_id=customer,
        category=category,
        cargo=cargo,
        pickup_city=start,
        dropoff_city=end,
        pickup_lat=plat,
        pickup_lng=plng,
        dropoff_lat=dlat,
        dropoff_lng=dlng,
        transport_date=day,
        transport_date_to=until,
        status=status,
    )


def remove(db) -> None:
    db.execute(text('DELETE FROM "user" WHERE id LIKE :prefix'), {"prefix": f"{PREFIX}%"})
    db.commit()
    print("Demo podaci obrisani.")


def seed(db, carrier_email: str) -> None:
    if db.scalar(select(Profile).where(Profile.user_id.like(f"{PREFIX}%")).limit(1)):
        raise SystemExit("Demo podaci već postoje. Prvo pokreni sa --remove.")
    carrier_id = db.scalar(text('SELECT id FROM "user" WHERE email = :email'), {"email": carrier_email})
    carrier = db.get(CarrierProfile, carrier_id) if carrier_id else None
    if carrier is None:
        raise SystemExit(f"{carrier_email} nije prevoznik u ovoj bazi.")
    vehicle = db.scalar(select(Vehicle).where(Vehicle.carrier_id == carrier_id).limit(1))
    today = date.today()

    for user_id, name in CUSTOMERS:
        add_user(db, user_id, name)
        db.add(Profile(user_id=user_id, role=Role.CUSTOMER))
    for user_id, name, kind, city, radius, vtype, payload in OTHER_CARRIERS:
        add_user(db, user_id, name)
        db.add(Profile(user_id=user_id, role=Role.CARRIER, city=city))
        lat, lng = PLACES[city]
        db.add(
            CarrierProfile(
                user_id=user_id, type=kind, display_name=name, base_city=city, base_lat=lat, base_lng=lng,
                radius_km=radius, services=[c.value for c in RequestCategory], setup_step=4,
            )
        )
    db.flush()
    other_vehicles = {}
    for user_id, *_, vtype, payload in OTHER_CARRIERS:
        v = Vehicle(carrier_id=user_id, type=vtype, payload_kg=payload)
        db.add(v)
        other_vehicles[user_id] = v

    open_requests = []
    for customer, category, start, end, cargo, days, extra in OPEN:
        day = today + timedelta(days=days)
        r = request(customer, category, start, end, cargo, day, day + timedelta(days=extra) if extra else None, RequestStatus.OPEN)
        db.add(r)
        open_requests.append(r)
    db.flush()

    # Other carriers already bid on some of the open requests
    for r, (bidder, price) in zip(open_requests[:4], [("demo-selidbe-dino", 140), ("demo-selidbe-dino", 90), ("demo-prevoz-bosna", 260), ("demo-trans-drina", 120)]):
        db.add(Offer(request_id=r.id, carrier_id=bidder, vehicle_id=other_vehicles[bidder].id, price_km=price, message="Mogu taj dan."))
        r.status = RequestStatus.HAS_OFFERS

    # The chosen carrier's history: past requests, their offers and how they ended
    for i, (start, end, category, days_ago, price, outcome) in enumerate(HISTORY):
        day = today - timedelta(days=days_ago)
        customer = CUSTOMERS[i % len(CUSTOMERS)][0]
        status = RequestStatus.AGREED if outcome == OfferStatus.ACCEPTED else RequestStatus.EXPIRED
        r = request(customer, category, start, end, "Završena tura (demo).", day, None, status)
        db.add(r)
        db.flush()
        sent = datetime.combine(day - timedelta(days=4), time(10), tzinfo=timezone.utc)
        db.add(
            Offer(request_id=r.id, carrier_id=carrier_id, vehicle_id=vehicle.id if vehicle else None, price_km=price,
                  status=outcome, created_at=sent, updated_at=sent)
        )
    db.commit()
    print(f"Napravljeno: {len(CUSTOMERS)} korisnika, {len(OTHER_CARRIERS)} prevoznika, {len(OPEN)} otvorenih oglasa, "
          f"{len(HISTORY)} ponuda u istoriji za {carrier_email}.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Demo podaci za lokalnu bazu.")
    parser.add_argument("--carrier", default="mailtest26849@logistix.test", help="Prevoznik koji dobija istoriju poslova")
    parser.add_argument("--remove", action="store_true", help="Obriši sve demo podatke")
    args = parser.parse_args()
    with SessionLocal() as db:
        remove(db) if args.remove else seed(db, args.carrier)
