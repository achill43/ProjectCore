"""Celery: the app and its beat schedule (celery_app), the base class that runs
async tasks with the API's DI (base), and the tasks themselves (tasks).

Not named `celery`: backend/src is on sys.path, and a package of that name
would shadow the library.
"""
