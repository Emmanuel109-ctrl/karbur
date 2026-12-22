"""Genere une collection Postman (v2.1) a partir de api/openapi.yaml.

Usage : python generate_postman.py [openapi.yaml] [collection.json]
"""

import json
import sys
from pathlib import Path

import yaml

HTTP_METHODS = ("get", "post", "put", "patch", "delete")

EXAMPLES = {
    "RegisterRequest": {
        "phone": "+229970000000",
        "fullName": "Emmanuel N.",
        "password": "MotDePasse123",
    },
    "LoginRequest": {"phone": "+229970000000", "password": "MotDePasse123"},
    "UserUpdate": {
        "fullName": "Emmanuel N.",
        "email": "emmanuel@example.com",
        "vehicle": "Toyota Corolla",
    },
    "ReservationCreate": {
        "stationId": "{{stationId}}",
        "productId": "{{productId}}",
        "quantityLiters": 20,
        "pickupAt": "2026-12-15T14:30:00Z",
    },
    "PaymentCreate": {
        "reservationId": "{{reservationId}}",
        "phoneNumber": "+229970000000",
        "provider": "MOCK",
    },
    "PaymentWebhook": {
        "providerRef": "MOCK-000123",
        "status": "SUCCEEDED",
        "amount": 14600,
        "reservationId": "{{reservationId}}",
    },
    "AvailabilityUpdate": {"price": 730, "available": True, "availableLiters": 320},
    "StationCreate": {
        "name": "Station Cotonou Centre",
        "brand": "Total",
        "address": "Boulevard Saint-Michel",
        "city": "Cotonou",
        "district": "Cotonou Centre",
        "latitude": 6.3654,
        "longitude": 2.4183,
        "phone": "+229970000000",
        "openingHours": "06:00-22:00",
        "services": ["Boutique", "Gonflage"],
        "isActive": True,
    },
    "AgentCreate": {
        "phone": "+229970001111",
        "fullName": "Agent Cotonou Centre",
        "stationId": "{{stationId}}",
    },
    "AdminUserCreate": {
        "phone": "+229970001111",
        "fullName": "Admin Bohicon",
        "role": "STATION_ADMIN",
        "stationId": "{{stationId}}",
    },
    "AdminUserUpdate": {"isActive": False},
    "RefundRequestCreate": {"amount": 5000, "phoneNumber": "+229970000000"},
    "ReportCreate": {
        "stationId": "{{stationId}}",
        "type": "AVAILABILITY",
        "message": "Le gasoil est annonce disponible mais la pompe est fermee.",
    },
    "Device": {"token": "fcm-device-token", "platform": "ANDROID"},
}

TEST_SCRIPTS = {
    "register": 'const b = pm.response.json(); pm.collectionVariables.set("token", b.tokens.accessToken);',
    "login": 'const b = pm.response.json(); pm.collectionVariables.set("token", b.tokens.accessToken);',
    "verifyOtp": 'const b = pm.response.json(); pm.collectionVariables.set("token", b.tokens.accessToken);',
    "listStations": 'const b = pm.response.json(); if (b.data && b.data.length) { pm.collectionVariables.set("stationId", b.data[0].id); }',
    "listStationProducts": 'const b = pm.response.json(); if (b.data && b.data.length) { pm.collectionVariables.set("productId", b.data[0].productId); }',
    "createReservation": 'const b = pm.response.json(); pm.collectionVariables.set("reservationId", b.id);',
    "createPayment": 'const b = pm.response.json(); pm.collectionVariables.set("paymentId", b.id);',
    "createRefundRequest": 'const b = pm.response.json(); pm.collectionVariables.set("refundRequestId", b.id);',
}


def resolve(spec, schema):
    if "$ref" in schema:
        name = schema["$ref"].split("/")[-1]
        return name, spec["components"]["schemas"][name]
    return None, schema


def example_for(spec, schema):
    name, node = resolve(spec, schema)
    if name and name in EXAMPLES:
        return EXAMPLES[name]
    if "example" in node:
        return node["example"]
    if "default" in node:
        return node["default"]
    kind = node.get("type")
    if kind == "object" or "properties" in node:
        result = {}
        for key, child in (node.get("properties") or {}).items():
            if child.get("nullable") and not child.get("example"):
                continue
            result[key] = example_for(spec, child)
        return result
    if kind == "array":
        item = node.get("items")
        return [example_for(spec, item)] if item else []
    if kind == "integer":
        return 0
    if kind == "number":
        return 0.0
    if kind == "boolean":
        return True
    if node.get("enum"):
        return node["enum"][0]
    return "string"


def build_item(spec, path, method, operation):
    operation_id = operation.get("operationId", method + path)
    name = operation.get("summary", operation_id)

    segments = []
    variables = []
    raw_path = ""
    for segment in path.strip("/").split("/"):
        if segment.startswith("{") and segment.endswith("}"):
            key = segment[1:-1]
            segments.append(f":{key}")
            variables.append({"key": key, "value": "{{" + key + "}}", "description": ""})
            raw_path += "/:" + key
        else:
            segments.append(segment)
            raw_path += "/" + segment

    query = []
    headers = []
    for parameter in operation.get("parameters", []):
        if "$ref" in parameter:
            ref = parameter["$ref"].split("/")[-1]
            parameter = spec["components"]["parameters"][ref]
        location = parameter.get("in")
        if location == "query":
            example = parameter.get("schema", {}).get("example")
            if example is not None:
                query.append({"key": parameter["name"], "value": str(example)})
        elif location == "header":
            value = "{{$guid}}" if parameter["name"] == "Idempotency-Key" else "signature"
            headers.append({"key": parameter["name"], "value": value})

    body = None
    if "requestBody" in operation:
        content = operation["requestBody"].get("content", {}).get("application/json")
        if content:
            payload = example_for(spec, content.get("schema", {}))
            headers.append({"key": "Content-Type", "value": "application/json"})
            body = {
                "mode": "raw",
                "raw": json.dumps(payload, indent=2, ensure_ascii=False),
                "options": {"raw": {"language": "json"}},
            }

    url = {
        "raw": "{{baseUrl}}" + raw_path,
        "host": ["{{baseUrl}}"],
        "path": segments,
    }
    if query:
        url["query"] = query
        url["raw"] += "?" + "&".join(f"{q['key']}={q['value']}" for q in query)
    if variables:
        url["variable"] = variables

    item = {
        "name": name,
        "request": {
            "method": method.upper(),
            "header": headers,
            "url": url,
        },
        "response": [],
    }
    if body:
        item["request"]["body"] = body
    if operation.get("description"):
        item["request"]["description"] = operation["description"].strip()
    if operation_id in TEST_SCRIPTS:
        item["event"] = [
            {
                "listen": "test",
                "script": {
                    "type": "text/javascript",
                    "exec": [TEST_SCRIPTS[operation_id]],
                },
            }
        ]
    return item


def main():
    source = Path(sys.argv[1] if len(sys.argv) > 1 else "openapi.yaml")
    target = Path(sys.argv[2] if len(sys.argv) > 2 else "postman_collection.json")
    spec = yaml.safe_load(source.read_text(encoding="utf-8"))

    tags = [tag["name"] for tag in spec.get("tags", [])]
    folders = {tag: [] for tag in tags}

    for path, methods in spec["paths"].items():
        for method in HTTP_METHODS:
            operation = methods.get(method)
            if not operation:
                continue
            tag = (operation.get("tags") or [tags[0] if tags else "Divers"])[0]
            folders.setdefault(tag, []).append(build_item(spec, path, method, operation))

    collection = {
        "info": {
            "name": "API Stations Carburant",
            "description": (
                "Collection generee depuis openapi.yaml. "
                "Renseigner baseUrl puis lancer Authentification > Se connecter : "
                "le jeton est memorise automatiquement."
            ),
            "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
        },
        "auth": {"type": "bearer", "bearer": [{"key": "token", "value": "{{token}}", "type": "string"}]},
        "variable": [
            {"key": "baseUrl", "value": "http://localhost:3000/api/v1"},
            {"key": "token", "value": ""},
            {"key": "stationId", "value": ""},
            {"key": "productId", "value": ""},
            {"key": "reservationId", "value": ""},
            {"key": "paymentId", "value": ""},
            {"key": "refundRequestId", "value": ""},
        ],
        "item": [
            {"name": tag, "item": folders[tag]}
            for tag in folders
            if folders[tag]
        ],
    }

    target.write_text(json.dumps(collection, indent=2, ensure_ascii=False), encoding="utf-8")
    total = sum(len(folder) for folder in folders.values())
    print(f"OK -> {target} | {len(folders)} dossiers | {total} requetes")


if __name__ == "__main__":
    main()
