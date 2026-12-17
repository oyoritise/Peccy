'use strict';

const localHosts = new Set(['localhost', '127.0.0.1']);
const isLiveServer = /^55\d\d$/.test(window.location.port);
const isLocalPage = localHosts.has(window.location.hostname) && window.location.port !== '8000';

if (isLiveServer || isLocalPage) {
    document.querySelectorAll('form[data-php-endpoint]').forEach((form) => {
        form.action = `http://${window.location.hostname}:8000${form.dataset.phpEndpoint}`;
    });
}
