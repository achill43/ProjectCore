from fastapi import FastAPI
from injector import Injector
from module import CoreModule, configure_for_production


def injector_setup(app: FastAPI | None = None):
    # The Celery worker (worker/base.py) builds its injector here too, without
    # an app, so both resolve handlers from the same modules.
    injector = Injector(
        [
            configure_for_production,
            CoreModule,
        ]
    )
    return injector
