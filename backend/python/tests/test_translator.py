import unittest
from unittest.mock import patch, MagicMock
from services.thread_translator import translate_thread, translate_feed

class TestTranslator(unittest.TestCase):
    
    @patch('services.translator.requests.post')
    @patch('services.translator.get_cached')
    @patch('services.translator.set_cached')
    def test_translate_thread(self, mock_set_cached, mock_get_cached, mock_post):
        # Setup mocks
        mock_get_cached.return_value = None # Force cache miss
        
        # Mock API response for thread content + 2 comments = 3 items
        mock_response = MagicMock()
        mock_response.json.return_value = [
            {"translatedText": "Thread Content Translated"},
            {"translatedText": "Comment 1 Translated"},
            {"translatedText": "Comment 2 Translated"}
        ]
        mock_response.status_code = 200
        mock_post.return_value = mock_response

        # Input data
        thread = {
            "id": "thread-123",
            "author": "user-1",
            "content": "Original Thread Content",
            "comments": [
                {"id": "c1", "author": "user-2", "content": "Original Comment 1"},
                {"id": "c2", "author": "user-3", "content": "Original Comment 2"}
            ]
        }
        
        # Execute
        result = translate_thread(thread, "en")
        
        # Verify
        self.assertEqual(result["translated_content"], "Thread Content Translated")
        self.assertEqual(result["comments"][0]["translated_content"], "Comment 1 Translated")
        self.assertEqual(result["comments"][1]["translated_content"], "Comment 2 Translated")
        
        # Verify original fields intact
        self.assertEqual(result["content"], "Original Thread Content")
        self.assertEqual(result["id"], "thread-123")
        self.assertEqual(result["author"], "user-1")
        self.assertEqual(result["comments"][0]["content"], "Original Comment 1")
        self.assertEqual(result["comments"][0]["id"], "c1")

    @patch('services.translator.requests.post')
    @patch('services.translator.get_cached')
    @patch('services.translator.set_cached')
    def test_translate_feed(self, mock_set_cached, mock_get_cached, mock_post):
        # Setup mocks
        mock_get_cached.return_value = None
        
        mock_response = MagicMock()
        mock_response.json.return_value = [
            {"translatedText": "Post 1 Translated"},
            {"translatedText": "Post 2 Translated"},
            {"translatedText": "Post 3 Translated"}
        ]
        mock_response.status_code = 200
        mock_post.return_value = mock_response
        
        # Input data
        posts = [
            {"id": "p1", "content": "Original Post 1"},
            {"id": "p2", "content": "Original Post 2"},
            {"id": "p3", "content": "Original Post 3"}
        ]
        
        # Execute
        result = translate_feed(posts, "fr")
        
        # Verify
        self.assertEqual(len(result), 3)
        self.assertEqual(result[0]["translated_content"], "Post 1 Translated")
        self.assertEqual(result[1]["translated_content"], "Post 2 Translated")
        self.assertEqual(result[2]["translated_content"], "Post 3 Translated")
        
        # Verify original fields
        self.assertEqual(result[0]["content"], "Original Post 1")

if __name__ == '__main__':
    unittest.main()
