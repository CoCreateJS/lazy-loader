module.exports = {
    "organizationId": "",
    "key": "",
    "host": "",
    "sources": [
        {
            "array": "files",
            "object": {
                "name": "index.html",
                "path": "/docs/lazy-loader",
                "pathname": "/docs/lazy-loader/index.html",
                "src": "{{./docs/index.html}}",
                "host": [
                    "*"
                ],
                "directory": "lazy-loader",
                "content-type": "{{content-type}}",
                "public": "true"
            }
        }
    ]
};