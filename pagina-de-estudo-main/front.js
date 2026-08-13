
const isLocalDev = ['localhost', '127.0.0.1', '::1', ''].includes(window.location.hostname);
const API_URL = isLocalDev
    ? 'http://localhost:3002/reviews'
    : '/.netlify/functions/reviews';

async function readJsonResponse(response) {
    const text = await response.text();

    if (!text) {
        return {};
    }

    try {
        return JSON.parse(text);
    } catch (error) {
        throw new Error(`Resposta inválida do servidor: ${text.slice(0, 120)}`);
    }
}

const nameInput = document.getElementById('comment-name');
const input = document.getElementById('comment-input');
const message = document.getElementById('comment-message');
const list = document.getElementById('comment-list');
const submitButton = document.getElementById('comment-submit');
const clearButton = document.getElementById('comment-clear');

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function showMessage(text, isWarning = false) {
    if (!message) {
        return;
    }

    message.textContent = text;
    message.classList.toggle('warning', isWarning);
}

function renderReviews(reviews) {
    if (!list) {
        return;
    }

    if (!reviews || reviews.length === 0) {
        list.innerHTML = `
            <div class="comment-empty">
                Ainda não há comentários. Seja o primeiro a comentar.
            </div>
        `;
        return;
    }

    list.innerHTML = reviews.map(function(review) {
        const date = review.created_at
            ? new Date(review.created_at).toLocaleString('pt-BR')
            : '';

        return `
            <article class="comment-item">
                <strong>${escapeHtml(review.name)}</strong>

                <p>${escapeHtml(review.text)}</p>

                <small>
                    ${date}
                </small>
            </article>
        `;
    }).join('');
}

async function requestReviews() {
    const response = await fetch(API_URL, {
        method: 'GET',
        headers: {
            'Content-Type': 'application/json'
        }
    });

    const payload = await readJsonResponse(response);

    if (!response.ok) {
        throw new Error(payload.error || 'Erro ao carregar os comentários.');
    }

    return payload.reviews || [];
}

async function loadReviews() {
    try {
        const reviews = await requestReviews();
        renderReviews(reviews);
    } catch (error) {
        console.error('Erro ao carregar reviews:', error);
        showMessage('Não foi possível carregar os comentários.', true);
        renderReviews([]);
    }
}

if (submitButton) {
    submitButton.addEventListener('click', async function() {
        const name = nameInput.value.trim();
        const text = input.value.trim();

        if (!name || !text) {
            showMessage('Por favor, preencha seu nome e a review antes de enviar.', true);
            return;
        }

        if (name.length > 40) {
            showMessage('O nome pode ter no máximo 40 caracteres.', true);
            return;
        }

        if (text.length > 300) {
            showMessage('A review pode ter no máximo 300 caracteres.', true);
            return;
        }

        submitButton.disabled = true;
        submitButton.textContent = 'Enviando...';

        try {
            const response = await fetch(API_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ name, text })
            });

            const payload = await readJsonResponse(response);

            if (!response.ok) {
                throw new Error(payload.error || 'Erro ao enviar review.');
            }

            showMessage('Review enviada com sucesso!');
            nameInput.value = '';
            input.value = '';
            await loadReviews();
        } catch (error) {
            console.error('Erro ao enviar review:', error);
            showMessage('Ocorreu um erro ao enviar sua review.', true);
        } finally {
            submitButton.disabled = false;
            submitButton.textContent = 'Enviar review';
        }
    });
}

if (clearButton) {
    clearButton.addEventListener('click', function() {
        nameInput.value = '';
        input.value = '';

        showMessage('Campos limpos.');
        nameInput.focus();
    });
}

loadReviews();