# Zadatak za tebe: rute za prevoznika (Python)

> **Urađeno 11.12.2026** na tvoj zahtjev: `app/routers/carrier.py` i `tests/test_carrier.py`. Prođi kroz kod uz ovaj opis i javi šta nije jasno.

Čarobnjak „Postavke profila“ treba dvije grupe ruta. Pišeš ih ti, a ja pregledam. Sve potrebno već postoji, samo treba spojiti.

## Šta već postoji (pogledaj kao uzor)

- `backend/app/routers/me.py`: `GET /me/profile`, `POST /me/role`, `PATCH /me/profile`. Ovo je obrazac koji kopiraš.
- `backend/app/models.py`: tabele `CarrierProfile` i `Vehicle` su gotove, sa migracijom.
- `backend/app/auth.py`: `AuthUser` ti daje prijavljenog korisnika (`user.id`). Samo ga dodaš kao parametar rute.
- `backend/tests/test_profile.py`: obrazac za testove (`client`, `headers`).

## Šta napisati

### 1. `backend/app/schemas.py`
- `CarrierProfileOut`: sva polja iz `CarrierProfile` osim `user_id`.
- `CarrierProfileUpdate`: sva polja koja prevoznik mijenja, svako opcionalno (`= None`). Dodaj i `setup_step: int | None = Field(default=None, ge=0, le=4)`. `radius_km` ograniči na 10–300 (`Field(ge=10, le=300)`).
- `VehicleIn` / `VehicleOut`: `payload_kg` obavezan i veći od 0 (`Field(gt=0)`), ostalo opcionalno.

### 2. Novi fajl `backend/app/routers/carrier.py`
- Helper `require_carrier(user, db) -> CarrierProfile`. Ako korisnik nije prevoznik, vraća **403**. Pogledaj `require_customer` u `routers/requests.py`.
- `GET /me/carrier-profile` vraća `CarrierProfileOut`.
- `PATCH /me/carrier-profile` mijenja samo poslana polja (`model_dump(exclude_unset=True)`, kao u `update_profile`).
- `GET /me/vehicles` vraća listu vozila tog prevoznika.
- `POST /me/vehicles` dodaje vozilo i vraća 201.
- `DELETE /me/vehicles/{vehicle_id}` vraća **404** ako vozilo ne postoji **ili pripada drugom prevozniku**. Ovo je bitna sigurnosna provjera.
- Registruj router u `app/main.py` (`app.include_router(...)`).

### 3. Testovi u `backend/tests/test_carrier.py`
- Korisnik (customer) dobija 403 na `/me/carrier-profile`.
- Prevoznik mijenja `base_city` i `radius_km`, a `GET` vraća nove vrijednosti.
- `radius_km = 5` vraća 422.
- Prevoznik ne može obrisati tuđe vozilo (napravi dva korisnika sa dva tokena).

## Kako provjeriti

```bash
cd backend
source .venv/bin/activate
python -m pytest -q
```

Pa otvori `http://127.0.0.1:8000/docs`, gdje FastAPI sam pravi dokumentaciju za nove rute.

## Frontend je već spreman

Tok `/pocetak/prevoznik` (4 koraka sa mapom) na kraju šalje:

- `PATCH /me/carrier-profile` sa `type`, `display_name`, `company_id_number`, `base_city`, `base_lat`, `base_lng`, `radius_km`, `services`, `setup_step: 4`
- `POST /me/vehicles` sa `type`, `payload_kg`, `has_lift`

Dok rute ne postoje, „Završi“ pokazuje poruku da backend još nema rute. Kad ih napišeš, tok proradi bez izmjena na frontendu. Javi mi pa pregledam kod.
