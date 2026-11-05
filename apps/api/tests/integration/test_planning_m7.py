

def _register(client, email: str, name: str):
    return client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "password123", "display_name": name},
    )


def _headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def test_checklist_tasks_assign_and_toggle(client):
    admin = _register(client, "plan-admin@example.com", "Admin")
    token = admin.json()["access_token"]
    headers = _headers(token)
    fam = client.post("/api/v1/families", json={"name": "Plan Fam"}, headers=headers)
    family_id = fam.json()["id"]
    admin_id = admin.json()["user"]["id"]

    member = _register(client, "plan-member@example.com", "Member")
    member_token = member.json()["access_token"]
    invite = fam.json()["invite_code"]
    client.post(
        "/api/v1/families/join",
        json={"invite_code": invite},
        headers=_headers(member_token),
    )
    member_id = member.json()["user"]["id"]

    checklist = client.post(
        f"/api/v1/families/{family_id}/planning/checklists",
        headers=headers,
        json={"title": "Weekly chores"},
    )
    assert checklist.status_code == 200
    checklist_id = checklist.json()["id"]

    task = client.post(
        f"/api/v1/families/{family_id}/planning/tasks",
        headers=headers,
        json={
            "title": "Take out trash",
            "checklist_id": checklist_id,
            "assigned_to": member_id,
        },
    )
    assert task.status_code == 200
    body = task.json()
    assert body["assigned_by"] == admin_id
    assert body["assigned_to"] == member_id
    assert body["checked"] is False
    task_id = body["id"]

    toggled = client.post(
        f"/api/v1/families/{family_id}/planning/tasks/{task_id}/toggle-checked",
        headers=_headers(member_token),
    )
    assert toggled.status_code == 200
    assert toggled.json()["checked"] is True

    listed = client.get(
        f"/api/v1/families/{family_id}/planning/tasks",
        headers=headers,
        params={"checklist_id": checklist_id},
    )
    assert listed.status_code == 200
    assert len(listed.json()) == 1
    assert listed.json()[0]["checked"] is True

    mine = client.get(
        f"/api/v1/families/{family_id}/planning/tasks",
        headers=_headers(member_token),
        params={"assigned_to": member_id},
    )
    assert len(mine.json()) == 1
