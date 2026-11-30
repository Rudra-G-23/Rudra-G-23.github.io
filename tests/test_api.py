import os
import unittest
from types import SimpleNamespace
from unittest.mock import patch

import main


class FakeCompletions:
    def create(self, **kwargs):
        self.request = kwargs
        message = SimpleNamespace(content="Rudra works with Python and SQL.")
        return SimpleNamespace(choices=[SimpleNamespace(message=message)])


class ChatApiTests(unittest.TestCase):
    def test_health_reports_active_model_and_data(self):
        status = main.health()

        self.assertEqual(status["status"], "ok")
        self.assertEqual(status["model"], "openai/gpt-oss-20b")
        self.assertGreater(status["knowledge_base_entries"], 0)

    def test_chat_uses_configured_groq_model(self):
        completions = FakeCompletions()
        client = SimpleNamespace(chat=SimpleNamespace(completions=completions))

        with (
            patch.object(main, "search", return_value=["Rudra uses Python and SQL."]),
            patch.object(main, "get_groq_client", return_value=client),
        ):
            response = main.chat(main.Query(question="What are Rudra's skills?"))

        self.assertEqual(response["answer"], "Rudra works with Python and SQL.")
        self.assertEqual(completions.request["model"], main.GROQ_MODEL)
        self.assertEqual(completions.request["reasoning_effort"], "low")

    def test_missing_groq_key_has_clear_error(self):
        main.get_groq_client.cache_clear()
        with patch.dict(os.environ, {}, clear=True):
            with self.assertRaisesRegex(RuntimeError, "GROQ_API_KEY is not configured"):
                main.get_groq_client()
        main.get_groq_client.cache_clear()


if __name__ == "__main__":
    unittest.main()
