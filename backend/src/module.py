import injector
from config import Settings, settings
from infrastructure.db.db import SessionLocal
from fastapi_injector import request_scope
from application.interfaces.email_client import EmailClientPort
from infrastructure.external.mailing.sendgrid_email_client_adapter import (
    SendgridEmailClientAdapter,
)
from domain.repositories.repositories import UserProfileRepository, UserRepository
from infrastructure.db.sqlalchemy_repositories.users.user_profile_repository import (
    UserProfileRepositorySQLAlchemy,
)
from infrastructure.db.sqlalchemy_repositories.users.user_repository import (
    UserRegisterRepositorySQLAlchemy,
)
from request_context import RequestContextProvider
from application.interfaces.file_storage_services import FileStorageService
from infrastructure.external.file_storage_services.local_file_storage_service import (
    LocalFileStorageService,
)
from application.interfaces.sms_client import SMSClientPort
from infrastructure.external.sms_sender.telegram_gateway_client import (
    TelegramGatewayClient,
)
from infrastructure.external.sms_sender.turbo_sms_client import TurboSMSClient
from application.interfaces.verification_code_sender import (
    VerificationCodeSenderPort,
)
from sqlalchemy.ext.asyncio.session import AsyncSession


def configure_for_production(binder: injector.Binder) -> None:
    binder.bind(Settings, to=settings)


class CoreModule(injector.Module):
    @injector.provider
    @request_scope
    def get_request_context(self) -> RequestContextProvider:
        return RequestContextProvider()

    @injector.provider
    @request_scope
    def get_session(self) -> AsyncSession:
        return SessionLocal()

    @injector.provider
    def provide_email_client(self, settings: Settings) -> EmailClientPort:
        return SendgridEmailClientAdapter(settings)

    @injector.provider
    def provide_sms_client(self, settings: Settings) -> SMSClientPort:
        return TurboSMSClient(settings)

    @injector.provider
    def provide_verification_code_sender(
        self, settings: Settings
    ) -> VerificationCodeSenderPort:
        return TelegramGatewayClient(settings)

    @injector.provider
    @request_scope
    def get_file_storage_service(self) -> FileStorageService:
        return LocalFileStorageService()

    @injector.provider
    @request_scope
    def get_user_repo(self, session: AsyncSession) -> UserRepository:
        return UserRegisterRepositorySQLAlchemy(session)

    @injector.provider
    @request_scope
    def get_user_profile_repo(self, session: AsyncSession) -> UserProfileRepository:
        return UserProfileRepositorySQLAlchemy(session)
