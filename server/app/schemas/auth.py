from pydantic import Field

from app.schemas.common import ApiModel


class LoginRequest(ApiModel):
    email: str
    password: str


class RegisterRequest(ApiModel):
    name: str = Field(min_length=2, max_length=80)
    email: str = Field(min_length=3, max_length=120)
    password: str = Field(min_length=6, max_length=128)


class Operator(ApiModel):
    id: str
    email: str
    name: str


class LoginResponse(ApiModel):
    access_token: str
    operator: Operator
