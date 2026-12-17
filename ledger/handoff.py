import re
from html import escape


def plain(text: str) -> str:
    """Keep user-authored notes on one line and out of Markdown structure."""
    text = escape(" ".join(text.split()), quote=False)
    return re.sub(r"([\\`*_{}\[\]()#+!|~])", r"\\\1", text)


def render(case: dict) -> str:
    lines = [
        f"# {case['id']} — {case['title']}",
        "",
        f"{case['account']} · {case['priority']} · Synthetic investigation",
        "",
        case["summary"],
        "",
        "## Findings",
        "",
    ]
    questions = {lead["id"]: lead["question"] for lead in case["leads"]}
    for finding in case["findings"]:
        refs = ", ".join(f"[{ref}](#{ref.lower()})" for ref in finding["event_ids"])
        label = (
            "Hypothesis (unverified)"
            if finding["kind"] == "Hypothesis"
            else "Observation"
        )
        lines += [
            f"- **{label}** — {plain(finding['note'])}",
            f"  - Evidence — {refs}",
            f"  - Recorded — {finding['recorded_at']}",
        ]
        if review := finding["review"]:
            lines.append(
                f"  - Assessment — {questions[review['lead_id']]} **{review['stance']}**"
            )
        if finding["next_step"]:
            lines.append(f"  - Next step — {plain(finding['next_step'])}")
    lines += ["", "## Questions to check", ""]
    lines.extend(f"- {lead['question']} **{lead['status']}**" for lead in case["leads"])
    lines += ["", "## Evidence timeline (UTC)", ""]
    for event in case["events"]:
        lines += [
            f"### {event['id']}",
            "",
            f"{event['occurred_at']} · {event['source']} · `{event['trace']}`",
            "",
            f"**{event['title']}** — {event['detail']}",
            "",
        ]
    return "\n".join(lines)
