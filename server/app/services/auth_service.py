import logging

from app.core.attempts import AttemptStore
from app.core.errors import AppError, invalid_credentials
from app.core.security import (
    DECOY_SECRET_HASH,
    hash_secret,
    issue_operator_jwt,
    new_id,
    verify_secret,
)
from app.infra.db.repositories import OperatorRecord, OperatorRepository
from app.schemas.auth import LoginRequest, LoginResponse, Operator, RegisterRequest

log = logging.getLogger(__name__)

# Hackathon demo accounts; there is no public sign-up. The password here is for local
# development only: production takes it from SEED_OPERATOR_PASSWORD.
SEED_OPERATORS = (
    ("mitra@haq.demo", "Demo Bank Mitra", "haq-demo-2026"),
    ("mitra2@haq.demo", "Second Bank Mitra", "haq-demo-2026"),
)


def to_schema(record: OperatorRecord) -> Operator:
    return Operator(id=record.id, email=record.email, name=record.name)


class AuthService:
    def __init__(
        self, operators: OperatorRepository, limiter: AttemptStore, seed_password: str | None
    ) -> None:
        self._operators = operators
        self._limiter = limiter
        self._seed_password = seed_password

    async def login(self, data: LoginRequest) -> LoginResponse:
        email = data.email.strip().lower()
        await self._limiter.check(email)
        record = await self._operators.get_by_email(email)
        # An email that is not registered still pays for a hash, so response time cannot be
        # used to find out which accounts exist.
        stored = record.password_hash if record is not None else DECOY_SECRET_HASH
        valid = verify_secret(stored, data.password)
        if record is None or not valid:
            await self._limiter.fail(email)
            raise invalid_credentials()
        await self._limiter.reset(email)
        return LoginResponse(access_token=issue_operator_jwt(record.id), operator=to_schema(record))

    async def register(self, data: RegisterRequest) -> LoginResponse:
        email = data.email.strip().lower()
        name = data.name.strip()
        if not name or "@" not in email:
            raise AppError("invalid_registration", 422, "Enter a valid name and email.")
        if await self._operators.get_by_email(email) is not None:
            raise AppError("email_exists", 409, "An account with this email already exists.")
        record = OperatorRecord(
            id=new_id("usr"),
            email=email,
            name=name,
            password_hash=hash_secret(data.password),
        )
        await self._operators.add(record)
        return LoginResponse(access_token=issue_operator_jwt(record.id), operator=to_schema(record))

    async def seed(self) -> int:
        """Creates missing demo accounts and returns how many exist afterwards."""
        if self._seed_password is None:
            log.warning("SEED_OPERATOR_PASSWORD not set; demo Bank Mitra accounts not created")
            return 0
        for email, name, _ in SEED_OPERATORS:
            if await self._operators.get_by_email(email) is None:
                await self._operators.add(
                    OperatorRecord(
                        id=new_id("op"),
                        email=email,
                        name=name,
                        password_hash=hash_secret(self._seed_password),
                    )
                )
        return len(SEED_OPERATORS)
