import re
from html import escape


def plain(text: str) -> str:
    """Keep user-authored notes on one line and out of Markdown structure."""
    text = escape(" ".join(text.split()), quote=False)
    return re.sub(r"([\\`*_{}\[\]()#+!|~])", r"\\\1", text)


def citation(ref: str) -> str:
    return f"[{ref}](#{ref.lower()})"


def finding_citation(ref: str, finding_at: str, correction_at: str | None) -> str:
    link = citation(ref)
    if correction_at is None:
        return link
    # Both SQLite timestamps use the same fixed-width UTC millisecond format.
    # A tie cannot establish order across the two tables.
    if correction_at == finding_at:
        return f"{link} **(see correction)**"
    when = "before" if correction_at < finding_at else "after"
    return f"{link} **(latest correction recorded {when} this finding)**"


def literal(text: str) -> list[str]:
    # Indent each line as literal Markdown code, including blank lines.
    return ["    " + line for line in text.split("\n")]


def render(case: dict) -> str:
    local = case["origin"] == "local"
    origin = "Local investigation" if local else "Synthetic investigation"
    account = plain(case["account"]) + " · " if case["account"] else ""
    lines = [
        f"# {case['id']} — {plain(case['title'])}",
        "",
        f"{account}{case['priority']} · {origin}",
        "",
        plain(case["summary"]),
        "",
        "## Findings",
        "",
    ]
    questions = {lead["id"]: plain(lead["question"]) for lead in case["leads"]}
    latest = {
        event["id"]: event["corrections"][0]["recorded_at"]
        for event in case["events"]
        if event["corrections"]
    }
    for finding in case["findings"]:
        refs = ", ".join(
            finding_citation(ref, finding["recorded_at"], latest.get(ref))
            for ref in finding["event_ids"]
        )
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
    if questions:
        lines += ["", "## Questions to check", ""]
    for lead in case["leads"]:
        line = f"- {plain(lead['question'])} **{lead['status']}**"
        if lead["corrected_event_ids"]:
            links = ", ".join(map(citation, lead["corrected_event_ids"]))
            line += f" · Review corrected evidence {links}"
        lines.append(line)
    lines += ["", "## Evidence timeline (UTC)", ""]
    for event in case["events"]:
        stamp = f"{event['occurred_at']} · {event['source']}"
        if event["trace"]:
            stamp += f" · `{event['trace']}`"
        lines += [f"### {event['id']}", ""]
        for index, correction in enumerate(event["corrections"]):
            label = "Latest correction" if index == 0 else "Earlier correction"
            lines += [
                f"**{label}** · {correction['recorded_at']}",
                "",
                *literal(correction["note"]),
                "",
            ]
        if event["corrections"]:
            lines += ["**Original entry**", ""]
        lines += [stamp, ""]
        if local:
            lines += [
                f"Entered manually · {event['recorded_at']}",
                "",
                f"**{plain(event['title'])}**",
                "",
            ]
            lines.extend(literal(event["detail"]))
            lines.append("")
        else:
            lines += [f"**{event['title']}** — {event['detail']}", ""]
    return "\n".join(lines)
