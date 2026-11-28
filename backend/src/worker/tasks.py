"""The Celery tasks. None at the moment.

Like a router, a task only sends a request to pydiator; the work is done by the
use case. Register it with @async_task from worker.celery_app, and import the
use case's request here: the worker imports this module (celery_app's include
list) before its first task, and that import is what registers the handler with
pydiator in the worker. Arguments go through the broker as JSON, so they are
plain values rather than request models.
"""
