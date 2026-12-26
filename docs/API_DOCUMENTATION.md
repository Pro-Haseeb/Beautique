# API Documentation

## `GET /api/services`
Returns active services and categories.

## `GET /api/staff`
Returns active staff and assigned services.

## `POST /api/appointments`
Creates a database-backed customer appointment.

Validation:
- At least one active service
- Qualified active staff (preferred or automatically selected)
- Basic customer name and phone
- ISO start timestamp

Responses include 400 for invalid input, 409 for no qualified staff/unavailable time, and 201 for creation. Successful responses include a secure random booking reference.
