"""Run against the local Compose project after docker compose up."""
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from urllib.error import HTTPError
from urllib.request import Request, urlopen
import json
import os
import secrets
import subprocess

base = "http://127.0.0.1:" + os.environ.get("CAMPUS_PORT", "8080") + "/api"
event = -secrets.randbelow(2**30) - 1


def sql(statement):
    subprocess.run(["docker", "compose", "exec", "-T", "db", "psql", "-U", "campus",
                    "-d", "campus", "-v", "ON_ERROR_STOP=1", "-c", statement], check=True)


def call(path, method="GET", payload=None):
    data = json.dumps(payload).encode() if payload is not None else None
    request = Request(base + path, method=method, data=data, headers={"Content-Type": "application/json"})
    try:
        with urlopen(request, timeout=15) as response:
            body = response.read()
            return response.status, json.loads(body) if body else None
    except HTTPError as error:
        return error.code, json.load(error)


def remaining():
    return next(e["remaining"] for e in call("/events")[1] if e["id"] == event)


if __name__ == "__main__":
    sql(f"INSERT INTO events VALUES ({event},'Concurrency test','Test','Test','Test fixture',1,1)")
    try:
        gate = Barrier(2)
        def book(index):
            gate.wait(timeout=5)
            return call(f"/events/{event}/tickets", "POST", {"email": f"student{index}@example.org"})

        with ThreadPoolExecutor(2) as pool:
            results = list(pool.map(book, range(2)))
        assert sorted(code for code, _ in results) == [201, 409], results
        assert next(body for code, body in results if code == 409)["message"] == "Sold out."
        assert remaining() == 0
        ticket = next(body["id"] for code, body in results if code == 201)
        for _ in range(2):
            assert call("/tickets/" + ticket, "DELETE")[0] == 204
        assert remaining() == 1
        print("Passed: one booking, one sold-out response, exactly one seat restored.")
    finally:
        sql(f"DELETE FROM tickets WHERE event_id={event}; DELETE FROM events WHERE id={event}")
