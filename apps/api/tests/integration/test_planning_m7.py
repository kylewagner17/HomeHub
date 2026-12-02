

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


def test_board_role_visibility_and_move(client):
    admin = _register(client, "board-admin@example.com", "Admin")
    headers = _headers(admin.json()["access_token"])
    fam = client.post("/api/v1/families", json={"name": "Board Fam"}, headers=headers)
    family_id = fam.json()["id"]
    admin_id = admin.json()["user"]["id"]

    member = _register(client, "board-member@example.com", "Member")
    member_token = member.json()["access_token"]
    member_headers = _headers(member_token)
    client.post(
        "/api/v1/families/join",
        json={"invite_code": fam.json()["invite_code"]},
        headers=member_headers,
    )
    member_id = member.json()["user"]["id"]

    outsider = _register(client, "board-out@example.com", "Out")
    outsider_headers = _headers(outsider.json()["access_token"])
    other = client.post(
        "/api/v1/families", json={"name": "Other"}, headers=outsider_headers
    )
    other_id = other.json()["id"]

    created = client.post(
        f"/api/v1/families/{family_id}/planning/boards",
        headers=headers,
        json={"title": "Weekend projects"},
    )
    assert created.status_code == 200
    board = created.json()
    titles = [column["title"] for column in board["columns"]]
    assert titles == ["To do", "In progress", "Done"]
    assert board["columns"][2]["marks_complete"] is True
    board_id = board["id"]
    todo_id = board["columns"][0]["id"]
    done_id = board["columns"][2]["id"]

    member_card = client.post(
        f"/api/v1/families/{family_id}/planning/tasks",
        headers=headers,
        json={"title": "Paint fence", "assigned_to": member_id, "column_id": todo_id},
    )
    assert member_card.status_code == 200
    assert member_card.json()["column_id"] == todo_id
    assert member_card.json()["checklist_id"] is None
    assert member_card.json()["checked"] is False
    member_task_id = member_card.json()["id"]

    admin_card = client.post(
        f"/api/v1/families/{family_id}/planning/tasks",
        headers=headers,
        json={"title": "Buy paint", "assigned_to": admin_id, "column_id": todo_id},
    )
    assert admin_card.status_code == 200
    admin_task_id = admin_card.json()["id"]

    both = client.post(
        f"/api/v1/families/{family_id}/planning/tasks",
        headers=headers,
        json={
            "title": "Nope",
            "assigned_to": member_id,
            "checklist_id": member_task_id,
            "column_id": todo_id,
        },
    )
    assert both.status_code == 422

    as_member = client.get(
        f"/api/v1/families/{family_id}/planning/boards/{board_id}",
        headers=member_headers,
    )
    assert as_member.status_code == 200
    visible = [
        task["id"]
        for column in as_member.json()["columns"]
        for task in column["tasks"]
    ]
    assert visible == [member_task_id]

    as_admin = client.get(
        f"/api/v1/families/{family_id}/planning/boards/{board_id}",
        headers=headers,
    )
    admin_visible = [
        task["id"]
        for column in as_admin.json()["columns"]
        for task in column["tasks"]
    ]
    assert set(admin_visible) == {member_task_id, admin_task_id}

    denied = client.post(
        f"/api/v1/families/{family_id}/planning/boards/{board_id}/tasks/{admin_task_id}/move",
        headers=member_headers,
        json={"column_id": done_id},
    )
    assert denied.status_code == 403

    moved = client.post(
        f"/api/v1/families/{family_id}/planning/boards/{board_id}/tasks/{member_task_id}/move",
        headers=member_headers,
        json={"column_id": done_id},
    )
    assert moved.status_code == 200
    assert moved.json()["column_id"] == done_id
    assert moved.json()["checked"] is True

    standalone = client.get(
        f"/api/v1/families/{family_id}/planning/tasks",
        headers=headers,
        params={"standalone": True},
    )
    assert standalone.json() == []

    assert (
        client.get(
            f"/api/v1/families/{family_id}/planning/boards/{board_id}",
            headers=outsider_headers,
        ).status_code
        == 403
    )
    assert (
        client.get(
            f"/api/v1/families/{other_id}/planning/boards/{board_id}",
            headers=outsider_headers,
        ).status_code
        == 404
    )


def test_default_assignee_everyone_main_board_and_history(client):
    admin = _register(client, "hist-admin@example.com", "Admin")
    headers = _headers(admin.json()["access_token"])
    admin_id = admin.json()["user"]["id"]
    fam = client.post("/api/v1/families", json={"name": "Hist Fam"}, headers=headers)
    family_id = fam.json()["id"]

    member = _register(client, "hist-member@example.com", "Member")
    member_headers = _headers(member.json()["access_token"])
    member_id = member.json()["user"]["id"]
    client.post(
        "/api/v1/families/join",
        json={"invite_code": fam.json()["invite_code"]},
        headers=member_headers,
    )

    boards = client.get(f"/api/v1/families/{family_id}/planning/boards", headers=headers)
    assert boards.status_code == 200
    assert len(boards.json()) == 1
    main = boards.json()[0]
    assert main["is_main"] is True
    assert main["title"] == "Main"
    blocked = client.delete(
        f"/api/v1/families/{family_id}/planning/boards/{main['id']}",
        headers=headers,
    )
    assert blocked.status_code == 409

    implied = client.post(
        f"/api/v1/families/{family_id}/planning/tasks",
        headers=headers,
        json={"title": "Mine by default"},
    )
    assert implied.status_code == 200
    assert implied.json()["assigned_by"] == admin_id
    assert implied.json()["assigned_to"] == admin_id
    assert implied.json()["recurrence"] == "once"

    board = client.get(
        f"/api/v1/families/{family_id}/planning/boards/{main['id']}",
        headers=headers,
    )
    todo_id = board.json()["columns"][0]["id"]
    done_id = board.json()["columns"][2]["id"]

    shared = client.post(
        f"/api/v1/families/{family_id}/planning/tasks",
        headers=headers,
        json={
            "title": "Family chore",
            "assign_everyone": True,
            "column_id": todo_id,
            "recurrence": "daily",
        },
    )
    assert shared.status_code == 200
    assert shared.json()["assigned_to"] is None
    shared_id = shared.json()["id"]

    as_member = client.get(
        f"/api/v1/families/{family_id}/planning/boards/{main['id']}",
        headers=member_headers,
    )
    visible = [
        task["id"] for column in as_member.json()["columns"] for task in column["tasks"]
    ]
    assert shared_id in visible

    moved = client.post(
        f"/api/v1/families/{family_id}/planning/boards/{main['id']}/tasks/{shared_id}/move",
        headers=member_headers,
        json={"column_id": done_id},
    )
    assert moved.status_code == 200
    assert moved.json()["checked"] is False
    assert moved.json()["column_id"] == todo_id

    once = client.post(
        f"/api/v1/families/{family_id}/planning/tasks",
        headers=headers,
        json={"title": "Take out bins", "assigned_to": member_id, "recurrence": "once"},
    )
    once_id = once.json()["id"]
    done = client.post(
        f"/api/v1/families/{family_id}/planning/tasks/{once_id}/toggle-checked",
        headers=member_headers,
    )
    assert done.status_code == 200
    assert done.json()["checked"] is True

    history = client.get(
        f"/api/v1/families/{family_id}/planning/completions",
        headers=member_headers,
    )
    assert history.status_code == 200
    rows = history.json()
    assert len(rows) == 2
    latest = next(row for row in rows if row["title"] == "Take out bins")
    assert latest["assigned_by"] == admin_id
    assert latest["assigned_to"] == member_id
    assert latest["completed_by"] == member_id
    assert latest["completed_at"]
    shared_row = next(row for row in rows if row["title"] == "Family chore")
    assert shared_row["assigned_to"] is None
    assert shared_row["completed_by"] == member_id
    assert shared_row["recurrence"] == "daily"


def test_milestone_links_calendar_without_changing_other_events(client):
    admin = _register(client, "mile-admin@example.com", "Admin")
    headers = _headers(admin.json()["access_token"])
    admin_id = admin.json()["user"]["id"]
    fam = client.post("/api/v1/families", json={"name": "Mile Fam"}, headers=headers)
    family_id = fam.json()["id"]

    member = _register(client, "mile-member@example.com", "Member")
    member_headers = _headers(member.json()["access_token"])
    member_id = member.json()["user"]["id"]
    client.post(
        "/api/v1/families/join",
        json={"invite_code": fam.json()["invite_code"]},
        headers=member_headers,
    )

    dentist = client.post(
        f"/api/v1/families/{family_id}/calendar/events",
        headers=headers,
        json={
            "title": "Dentist",
            "starts_at": "2026-06-01T15:00:00Z",
            "ends_at": "2026-06-01T16:00:00Z",
            "visibility": "family",
        },
    )
    assert dentist.status_code == 200
    dentist_id = dentist.json()["id"]

    missing_due = client.post(
        f"/api/v1/families/{family_id}/planning/tasks",
        headers=headers,
        json={"title": "No date", "milestone": True, "assigned_to": member_id},
    )
    assert missing_due.status_code == 422

    milestone = client.post(
        f"/api/v1/families/{family_id}/planning/tasks",
        headers=headers,
        json={
            "title": "Dentist",
            "assigned_to": member_id,
            "milestone": True,
            "due_at": "2026-06-01T15:00:00Z",
        },
    )
    assert milestone.status_code == 200
    body = milestone.json()
    assert body["milestone"] is True
    assert body["calendar_event_id"]
    event_id = body["calendar_event_id"]
    task_id = body["id"]

    june = {"start": "2026-06-01T00:00:00Z", "end": "2026-06-03T00:00:00Z"}
    admin_june = client.get(
        f"/api/v1/families/{family_id}/calendar/events",
        headers=headers,
        params=june,
    )
    assert [row["id"] for row in admin_june.json()] == [dentist_id]
    assert admin_june.json()[0]["title"] == "Dentist"
    assert admin_june.json()[0]["ends_at"].startswith("2026-06-01T16:00:00")

    member_june = client.get(
        f"/api/v1/families/{family_id}/calendar/events",
        headers=member_headers,
        params=june,
    )
    linked = next(row for row in member_june.json() if row["id"] == event_id)
    assert linked["external_provider"] == "homehub_planning"
    assert linked["external_uid"] == task_id
    assert linked["visibility"] == "personal"
    kept = next(row for row in member_june.json() if row["id"] == dentist_id)
    assert kept["ends_at"].startswith("2026-06-01T16:00:00")

    moved = client.patch(
        f"/api/v1/families/{family_id}/planning/tasks/{task_id}",
        headers=member_headers,
        json={"due_at": "2026-07-01T15:00:00Z"},
    )
    assert moved.status_code == 200
    assert moved.json()["calendar_event_id"] == event_id

    july = {"start": "2026-07-01T00:00:00Z", "end": "2026-07-03T00:00:00Z"}
    member_july = client.get(
        f"/api/v1/families/{family_id}/calendar/events",
        headers=member_headers,
        params=july,
    )
    assert [row["id"] for row in member_july.json()] == [event_id]
    still = client.get(
        f"/api/v1/families/{family_id}/calendar/events",
        headers=headers,
        params=june,
    )
    assert still.json()[0]["id"] == dentist_id
    assert still.json()[0]["ends_at"].startswith("2026-06-01T16:00:00")

    cleared = client.patch(
        f"/api/v1/families/{family_id}/planning/tasks/{task_id}",
        headers=headers,
        json={"milestone": False},
    )
    assert cleared.status_code == 200
    assert cleared.json()["calendar_event_id"] is None
    after = client.get(
        f"/api/v1/families/{family_id}/calendar/events",
        headers=member_headers,
        params=july,
    )
    assert after.json() == []

    shared = client.post(
        f"/api/v1/families/{family_id}/planning/tasks",
        headers=headers,
        json={
            "title": "Family trip",
            "assign_everyone": True,
            "milestone": True,
            "due_at": "2026-08-01T00:00:00Z",
        },
    )
    private = client.post(
        f"/api/v1/families/{family_id}/planning/tasks",
        headers=headers,
        json={
            "title": "Parent only",
            "assigned_to": admin_id,
            "milestone": True,
            "due_at": "2026-08-02T00:00:00Z",
        },
    )
    listed = client.get(
        f"/api/v1/families/{family_id}/planning/milestones",
        headers=member_headers,
    )
    titles = {row["title"] for row in listed.json()}
    assert "Family trip" in titles
    assert "Parent only" not in titles
    assert shared.json()["calendar_event_id"]
    assert private.json()["calendar_event_id"] != shared.json()["calendar_event_id"]

    outsider = _register(client, "mile-out@example.com", "Out")
    assert (
        client.get(
            f"/api/v1/families/{family_id}/planning/milestones",
            headers=_headers(outsider.json()["access_token"]),
        ).status_code
        == 403
    )
