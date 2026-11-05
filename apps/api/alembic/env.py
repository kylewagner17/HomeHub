from logging.config import fileConfig

from alembic import context
from sqlalchemy import engine_from_config, pool

from homehub.config import get_settings
from homehub.db.base import Base
from homehub.modules.auth import models as auth_models  # noqa: F401
from homehub.modules.calendar import models as calendar_models  # noqa: F401
from homehub.modules.families import models as families_models  # noqa: F401
from homehub.modules.groceries import models as groceries_models  # noqa: F401
from homehub.modules.integrations import models as integrations_models  # noqa: F401
from homehub.modules.planning import models as planning_models  # noqa: F401
from homehub.modules.sync import models as sync_models  # noqa: F401

config = context.config
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata
settings = get_settings()
config.set_main_option("sqlalchemy.url", settings.database_url)


def run_migrations_offline() -> None:
    url = config.get_main_option("sqlalchemy.url")
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )
    with connectable.connect() as connection:
        context.configure(connection=connection, target_metadata=target_metadata)
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
