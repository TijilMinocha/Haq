from app.core.clock import today_ist
from app.core.errors import AppError
from app.domain.models import ELIGIBLE_LIKE, DocumentKind, EventType, Language, Scheme
from app.infra.pdf import overlay
from app.infra.pdf.render import join_pdfs, render_pdf
from app.schemas.case import CaseView
from app.schemas.document import (
    DeathCertificateFields,
    IdentityFields,
    PassbookFields,
)
from app.schemas.evaluation import CoverResult
from app.services.forms.data import FormData, build
from app.services.forms.labels import DOCUMENT_NAMES, RELATIONS_HI
from app.services.forms.official_values import official_values


def _applicable_cover(view: CaseView, scheme: Scheme) -> CoverResult:
    cover = next((c for c in view.evaluation.covers if c.scheme == scheme), None)
    if cover is None or cover.status not in ELIGIBLE_LIKE:
        raise AppError(
            "form_not_applicable",
            409,
            "This case is not eligible for that scheme.",
            {"scheme": scheme},
        )
    return cover


def _form_data(view: CaseView, scheme: Scheme) -> FormData:
    return build(view, _applicable_cover(view, scheme))


def claim_form(view: CaseView, scheme: Scheme) -> bytes:
    data = _form_data(view, scheme)
    details = render_pdf("claim_form.html.j2", f=data)
    official = overlay.load_official(scheme.value)
    if official is None:
        return details
    # Branches want their own form on top; Haq's pages carry the checklist and evidence.
    return join_pdfs([overlay.fill(official, official_values(data)), details])


def escalation_letter(view: CaseView, scheme: Scheme) -> bytes:
    """One letter in Hindi and English, the family's language first: the family reads one
    copy and the branch staff the other."""
    data = _form_data(view, scheme)
    order = ["hi", "en"] if view.language is Language.HI else ["en", "hi"]
    return join_pdfs([render_pdf("escalation_letter.html.j2", f=data, lang=lang) for lang in order])


def affidavit(view: CaseView) -> bytes:
    """Bilingual One-and-Same-Person Affidavit for minor spelling variations across documents."""
    passbook = next(
        (d.fields for d in view.documents if isinstance(d.fields, PassbookFields)), None
    )
    death_cert = next(
        (d.fields for d in view.documents if isinstance(d.fields, DeathCertificateFields)), None
    )
    name_entries: list[dict[str, str]] = []
    for doc in view.documents:
        recorded: str | None = None
        if isinstance(doc.fields, PassbookFields):
            recorded = doc.fields.account_holder
        elif isinstance(doc.fields, DeathCertificateFields):
            recorded = doc.fields.deceased_name
        elif isinstance(doc.fields, IdentityFields) and doc.kind is DocumentKind.AADHAAR_DECEASED:
            recorded = doc.fields.name
        if recorded:
            doc_en, doc_hi = DOCUMENT_NAMES[doc.kind]
            name_entries.append({"doc_en": doc_en, "doc_hi": doc_hi, "name": recorded})

    if not name_entries and view.subject.name:
        name_entries.append(
            {"doc_en": "Case record", "doc_hi": "केस रिकॉर्ड", "name": view.subject.name}
        )

    primary_name = (
        (passbook.account_holder if passbook else None)
        or view.subject.name
        or (death_cert.deceased_name if death_cert else None)
    )
    account = (
        f"XXXXXXXX{passbook.account_last4}" if passbook and passbook.account_last4 else None
    )
    claimant_name = view.nominee.name or (passbook.nominee_name if passbook else None)
    relation_en = view.nominee.relation
    relation_hi = (
        RELATIONS_HI.get(relation_en.strip().lower()) if relation_en else None
    )
    is_death = view.event.type in (EventType.NATURAL_DEATH, EventType.ACCIDENTAL_DEATH)
    ctx = {
        "case_code": view.code,
        "prepared_on": today_ist().strftime("%d-%m-%Y"),
        "primary_name": primary_name,
        "claimant_name": claimant_name,
        "relation_en": relation_en,
        "relation_hi": relation_hi or relation_en,
        "account": account,
        "bank": passbook.bank if passbook else None,
        "branch": passbook.branch if passbook else None,
        "is_death": is_death,
        "name_entries": name_entries,
    }
    order = ["hi", "en"] if view.language is Language.HI else ["en", "hi"]
    return join_pdfs([render_pdf("affidavit.html.j2", lang=lang, **ctx) for lang in order])
