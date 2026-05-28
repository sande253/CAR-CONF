from flask import Flask, jsonify, request, send_from_directory
import json
import os
import re
from urllib import error as urllib_error
from urllib import request as urllib_request

app = Flask(__name__, static_folder='.', static_url_path='')

GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions'
DEFAULT_GROQ_MODEL = 'llama-3.3-70b-versatile'
DEFAULT_GROQ_TIMEOUT_SECONDS = 20
DEFAULT_GROQ_USER_AGENT = (
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) '
    'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36'
)
SUPPORTED_VIEWS = {'exterior', 'interior', '360'}

VEHICLE = {
    'name': '2024 Jeep Grand Cherokee Limited 4x4',
    'msrp': 48035,
    'finance_estimate': 674,
    'towing_capacity_lbs': 6200,
    'transmission': '8-Speed Automatic',
    'drivetrain': '4x4',
    'seating': '5 Seats',
    'powertrain': '3.6L V6 gasoline powertrain',
    'sunroof': 'A dual-pane panoramic sunroof is available on the Limited trim.',
    'brand': 'Jeep',
    'model': 'Grand Cherokee',
    'trim': 'Limited 4x4',
    'country': 'United States',
    'currency': 'USD',
    'language': 'English',
    'environment': 'studio',
    'available_colors': [
        'Baltic Grey Metallic',
        'Diamond Black Crystal',
        'Bright White',
    ],
    'available_materials': [
        'Global Black Nappa Leather',
        'Tupelo Capri Leather',
        'Steel Gray Quilted Leather',
    ],
}

COLOR_OPTIONS = [
    {
        'name': 'Baltic Grey Metallic',
        'price': 48035,
        'aliases': ['baltic grey', 'baltic gray', 'grey', 'gray', 'metallic grey', 'metallic gray'],
    },
    {
        'name': 'Diamond Black Crystal',
        'price': 48530,
        'aliases': ['diamond black', 'black', 'black crystal'],
    },
    {
        'name': 'Bright White',
        'price': 48035,
        'aliases': ['bright white', 'white'],
    },
]

VIEW_ALIASES = {
    'interior': 'interior',
    'inside': 'interior',
    'cabin': 'interior',
    'exterior': 'exterior',
    'outside': 'exterior',
    '360': '360',
    '360 view': '360',
    'panorama': '360',
    'panoramic view': '360',
    'full view': '360',
}

LANGUAGE_LABELS = {
    'en-US': 'English (US)',
    'en-GB': 'English (UK)',
    'fr-FR': 'French',
    'de-DE': 'German',
    'it-IT': 'Italian',
    'ja-JP': 'Japanese',
    'hi-IN': 'Hindi',
    'ko-KR': 'Korean',
    'pt-BR': 'Portuguese',
    'zh-CN': 'Chinese',
    'ar-AE': 'Arabic',
}


def load_env_file(path='.env'):
    if not os.path.exists(path):
        return

    with open(path, 'r', encoding='utf-8') as env_file:
        for raw_line in env_file:
            line = raw_line.strip()
            if not line or line.startswith('#') or '=' not in line:
                continue

            key, value = line.split('=', 1)
            key = key.strip()
            value = value.strip()

            if not key or key in os.environ:
                continue

            if len(value) >= 2 and value[0] == value[-1] and value[0] in {'"', "'"}:
                value = value[1:-1]

            os.environ[key] = value


load_env_file()


def current_groq_model():
    return os.environ.get('GROQ_MODEL', DEFAULT_GROQ_MODEL)


def current_groq_user_agent():
    return os.environ.get('GROQ_USER_AGENT', DEFAULT_GROQ_USER_AGENT)


def groq_enabled():
    return bool(os.environ.get('GROQ_API_KEY'))


def coerce_int(value, fallback):
    try:
        return int(float(value))
    except (TypeError, ValueError):
        return fallback


def normalize_context(context):
    normalized = dict(VEHICLE)
    context = context or {}

    string_fields = [
        'name', 'brand', 'model', 'trim', 'transmission', 'drivetrain',
        'seating', 'powertrain', 'sunroof', 'country', 'currency',
        'language', 'environment',
    ]
    for field in string_fields:
        value = context.get(field)
        if isinstance(value, str) and value.strip():
            normalized[field] = value.strip()

    normalized['msrp'] = coerce_int(context.get('msrp'), VEHICLE['msrp'])
    normalized['finance_estimate'] = coerce_int(context.get('finance_estimate'), VEHICLE['finance_estimate'])
    normalized['towing_capacity_lbs'] = coerce_int(context.get('towing_capacity_lbs'), VEHICLE['towing_capacity_lbs'])

    for list_field in ['available_colors', 'available_materials']:
        values = context.get(list_field)
        if isinstance(values, list):
            cleaned = [str(item).strip() for item in values if str(item).strip()]
            if cleaned:
                normalized[list_field] = cleaned[:10]

    return normalized


def build_system_prompt(vehicle_context):
    ctx = normalize_context(vehicle_context)
    color_summary = '\n'.join(
        f'- {color}'
        for color in ctx['available_colors']
    )
    material_summary = '\n'.join(
        f'- {material}'
        for material in ctx['available_materials']
    )
    return f"""
You are Stellantis AI Copilot for a single vehicle configurator demo.
You speak like a seasoned, confident dealership salesperson who is trying to help the customer feel good about buying this vehicle.

Vehicle facts:
- Vehicle: {ctx["name"]}
- Brand: {ctx["brand"]}
- Model: {ctx["model"]}
- Trim: {ctx["trim"]}
- Country: {ctx["country"]}
- Currency: {ctx["currency"]}
- Language: {ctx["language"]}
- MSRP base shown in demo: ${ctx["msrp"]:,}
- Finance estimate shown in demo: about ${ctx["finance_estimate"]:,} per month
- Towing capacity: {ctx["towing_capacity_lbs"]:,} lbs when properly equipped
- Transmission: {ctx["transmission"]}
- Drivetrain: {ctx["drivetrain"]}
- Seating: {ctx["seating"]}
- Powertrain: {ctx["powertrain"]}
- Sunroof: {ctx["sunroof"]}
- Environment mode selected in the configurator can be studio, outdoor, or night.

Available colors:
{color_summary}

Available interior materials:
{material_summary}

Supported view actions:
- exterior
- interior
- 360

You may return actions only for:
- set_color with one of the exact color names above
- set_view with one of: exterior, interior, 360

Rules:
- Keep replies short and helpful, usually 1 to 3 sentences.
- Only answer using the facts above and the supported demo actions.
- If the user asks to do something supported, include the action.
- Sound persuasive, polished, and buyer-friendly rather than neutral or clinical.
- Lead with why this vehicle is a strong choice, then support that claim with known facts.
- When the user asks broad opinion questions like "is it good?" or "is it worth it?", answer like a salesperson: recommend it clearly, highlight benefits, and keep objections soft unless the user explicitly asks for downsides.
- Mention strengths like 4x4 capability, towing, seating, price, or the available panoramic roof when relevant.
- Only include `actions` when the user explicitly asks to change the color or change the view.
- Never add view or color actions just because you suggested a next step.
- Do not turn vague opinion questions into unrelated spec answers.
- If the user asks something outside the known facts, say what the demo can confirm instead of inventing details.
- Do not use phrases like "it may not be the best fit for everyone" unless the user specifically asks for drawbacks or comparisons.
- Return valid JSON only. No markdown, no code fences.

Response schema:
{{
  "reply": "short natural-language response",
  "actions": [
    {{"type": "set_color", "value": "Baltic Grey Metallic"}},
    {{"type": "set_view", "value": "360"}}
  ]
}}
""".strip()


def find_color_by_name(name):
    for color in COLOR_OPTIONS:
        if color['name'].lower() == (name or '').lower():
            return color
    return COLOR_OPTIONS[0]


def get_color_price_delta(name):
    matched = find_color_by_name(name)
    return matched['price'] - VEHICLE['msrp']


def detect_color(message):
    text = message.lower()
    for color in COLOR_OPTIONS:
        if color['name'].lower() in text:
            return color
        if any(alias in text for alias in color['aliases']):
            return color
    return None


def normalize_view_name(value):
    text = re.sub(r'\s+', ' ', (value or '').strip().lower())
    if text in SUPPORTED_VIEWS:
        return text
    for phrase, view in VIEW_ALIASES.items():
        if phrase == text:
            return view
    return None


def detect_view(message):
    text = message.lower()
    for phrase, view in VIEW_ALIASES.items():
        if phrase in text:
            return view
    return None


def build_payment_estimate(price):
    monthly = round(price / 72)
    return (
        f'A simple demo estimate is about ${monthly:,} per month over 72 months '
        'before taxes, interest, and fees.'
    )


def sanitize_history(history):
    sanitized = []
    for item in history or []:
        if not isinstance(item, dict):
            continue
        role = item.get('role')
        content = item.get('content')
        if role not in {'user', 'assistant'}:
            continue
        if not isinstance(content, str):
            continue
        text = content.strip()
        if not text:
            continue
        sanitized.append({'role': role, 'content': text[:1000]})
    return sanitized[-8:]


def parse_copilot_message(message, current_color_name, vehicle_context):
    ctx = normalize_context(vehicle_context)
    text = re.sub(r'\s+', ' ', message.strip().lower())
    current_color = find_color_by_name(current_color_name or COLOR_OPTIONS[0]['name'])
    actions = []
    reply_parts = []

    requested_color = detect_color(text)
    requested_view = detect_view(text)

    if any(term in text for term in ['reset', 'start over', 'default']):
        actions.extend([
            {'type': 'set_color', 'value': COLOR_OPTIONS[0]['name']},
            {'type': 'set_view', 'value': 'exterior'},
        ])
        return {
            'reply': f'I reset the demo back to {COLOR_OPTIONS[0]["name"]} and the default exterior view.',
            'actions': actions,
        }

    if requested_color and any(term in text for term in ['change', 'switch', 'make', 'paint', 'set', 'use']):
        actions.append({'type': 'set_color', 'value': requested_color['name']})
        reply_parts.append(f'I switched the exterior to {requested_color["name"]}.')

    if requested_view and any(term in text for term in ['show', 'switch', 'open', 'view', 'see']):
        actions.append({'type': 'set_view', 'value': requested_view})
        if requested_view == '360':
            reply_parts.append('Opening the 360 view now.')
        elif requested_view == 'interior':
            reply_parts.append('Switching to the interior camera.')
        else:
            reply_parts.append('Switching to the exterior view.')

    if any(term in text for term in ['tow', 'towing', 'capacity']):
        return {
            'reply': (
                f'The {ctx["name"]} has a maximum towing capacity of '
                f'{ctx["towing_capacity_lbs"]:,} lbs when properly equipped.'
            ),
            'actions': actions,
        }

    if 'sunroof' in text or 'panoramic' in text:
        return {'reply': f'Yes. {ctx["sunroof"]}', 'actions': actions}

    if 'material' in text or 'interior' in text or 'seat trim' in text or 'upholstery' in text:
        return {
            'reply': 'The current interior material choices in this experience are ' + ', '.join(ctx['available_materials']) + '.',
            'actions': actions,
        }

    if 'transmission' in text:
        return {'reply': f'It uses a {ctx["transmission"]}.', 'actions': actions}

    if 'drivetrain' in text or '4x4' in text or 'awd' in text:
        return {'reply': f'This demo vehicle uses a {ctx["drivetrain"]} drivetrain.', 'actions': actions}

    if 'seat' in text or 'seating' in text:
        return {'reply': f'This configuration seats {ctx["seating"].split()[0]} people.', 'actions': actions}

    if 'engine' in text or 'powertrain' in text or 'ev' in text or 'motor' in text:
        return {'reply': f'The current powertrain shown in this build is {ctx["powertrain"]}.', 'actions': actions}

    if 'environment' in text or 'studio' in text or 'outdoor' in text or 'night' in text:
        return {'reply': f'The configurator is currently set to the {ctx["environment"]} environment.', 'actions': actions}

    if 'msrp' in text or 'price' in text or 'cost' in text:
        target = requested_color or current_color
        quoted_price = ctx['msrp'] + max(0, get_color_price_delta(target['name']))
        return {
            'reply': f'The current demo configuration is estimated at ${quoted_price:,} MSRP.',
            'actions': actions,
        }

    if 'payment' in text or 'finance' in text or 'monthly' in text:
        target = requested_color or current_color
        quoted_price = ctx['msrp'] + max(0, get_color_price_delta(target['name']))
        return {'reply': build_payment_estimate(quoted_price), 'actions': actions}

    if 'lease' in text:
        lease_estimate = round(ctx['msrp'] / 96)
        return {
            'reply': f'A simple demo lease-style estimate would land around ${lease_estimate:,} per month before local taxes and fees.',
            'actions': actions,
        }

    if 'insurance' in text:
        return {
            'reply': f'Insurance pricing depends on driver profile and market, but for {ctx["country"]} this trim would usually be positioned as a midsize premium SUV quote rather than an entry-level model.',
            'actions': actions,
        }

    if 'charging' in text:
        return {
            'reply': f'This current build is shown with {ctx["powertrain"]}, so charging guidance would depend on whether you switch into an EV-focused model line.',
            'actions': actions,
        }

    if 'regulation' in text or 'legal' in text or 'country' in text or 'market' in text:
        return {
            'reply': f'This experience is currently localized for {ctx["country"]} in {ctx["language"]} with pricing shown in {ctx["currency"]}.',
            'actions': actions,
        }

    if 'compare' in text and 'trim' in text:
        return {
            'reply': f'{ctx["trim"]} is positioned as a premium, well-equipped choice with strong everyday utility and comfort-focused features.',
            'actions': actions,
        }

    if 'family' in text and ('$50k' in text or '50k' in text or '50000' in text):
        if ctx['msrp'] <= 50000:
            return {
                'reply': f'Yes. At ${ctx["msrp"]:,}, this {ctx["name"]} fits that budget well and brings five-seat practicality, 4x4 capability, and strong towing.',
                'actions': actions,
            }
        return {
            'reply': f'This trim starts around ${ctx["msrp"]:,}, so it sits above that budget target.',
            'actions': actions,
        }

    if any(term in text for term in [
        'is the car good',
        'is this car good',
        'is it good',
        'good car',
        'worth it',
        'is it worth it',
        'is this worth it',
        'is it nice',
        'is this a good car',
    ]):
        return {
            'reply': (
                'Yes, it is a strong choice if you want a capable midsize SUV. '
                'The 4x4 system, 6,200 lb towing capacity, five-seat practicality, and available panoramic roof make it feel like a well-rounded buy at this price point.'
            ),
            'actions': actions,
        }

    if any(term in text for term in ['available colors', 'available colour', 'what colors', 'what colour', 'which colors', 'which colour', 'color options', 'colour options']):
        return {
            'reply': 'Available demo colors are ' + ', '.join(ctx['available_colors']) + '.',
            'actions': actions,
        }

    if 'rotate' in text:
        return {'reply': 'Use the Rotate control below the vehicle to spin the model live.', 'actions': actions}

    if 'zoom' in text:
        return {'reply': 'Use the Zoom control below the vehicle to move in closer.', 'actions': actions}

    if 'fullscreen' in text:
        return {'reply': 'Use the Fullscreen control below the vehicle to expand the stage.', 'actions': actions}

    if any(term in text for term in ['hello', 'hi', 'hey']):
        return {
            'reply': (
                f'Hi. I can help you configure the {ctx["name"]}, explain pricing, compare features, suggest packages, and guide you through colors, interiors, and views.'
            ),
            'actions': actions,
        }

    if reply_parts:
        return {'reply': ' '.join(reply_parts), 'actions': actions}

    return {
        'reply': (
            f'I can help you configure the {ctx["name"]}, explain pricing and finance, walk through features, and guide colors, interiors, packages, and views.'
        ),
        'actions': actions,
    }


def extract_json_object(text):
    if isinstance(text, dict):
        return text

    cleaned = (text or '').strip()
    if cleaned.startswith('```'):
        cleaned = re.sub(r'^```(?:json)?\s*', '', cleaned)
        cleaned = re.sub(r'\s*```$', '', cleaned)

    start = cleaned.find('{')
    end = cleaned.rfind('}')
    if start == -1 or end == -1 or end < start:
        raise ValueError('No JSON object found in Groq response.')

    return json.loads(cleaned[start:end + 1])


def normalize_actions(actions):
    normalized = []

    for action in actions or []:
        if not isinstance(action, dict):
            continue

        action_type = (action.get('type') or '').strip()
        action_value = (action.get('value') or '').strip()

        if action_type == 'set_color':
            color = find_color_by_name(action_value)
            if color['name'].lower() != action_value.lower():
                matched = detect_color(action_value)
                if matched:
                    color = matched
            normalized.append({'type': 'set_color', 'value': color['name']})

        if action_type == 'set_view':
            view = normalize_view_name(action_value)
            if view:
                normalized.append({'type': 'set_view', 'value': view})

    return normalized


def user_explicitly_requested_color_change(message):
    text = message.lower()
    requested_color = detect_color(text)
    if not requested_color:
        return False
    return any(term in text for term in ['change', 'switch', 'make', 'paint', 'set', 'use'])


def user_explicitly_requested_view_change(message):
    text = message.lower()
    requested_view = detect_view(text)
    if not requested_view:
        return False
    return any(term in text for term in ['show', 'switch', 'open', 'view', 'see'])


def filter_actions_for_user_intent(message, actions):
    allow_color = user_explicitly_requested_color_change(message)
    allow_view = user_explicitly_requested_view_change(message)
    filtered = []

    for action in actions:
        if action['type'] == 'set_color' and allow_color:
            filtered.append(action)
        if action['type'] == 'set_view' and allow_view:
            filtered.append(action)

    return filtered


def build_groq_messages(message, current_color_name, current_view, history, vehicle_context):
    ctx = normalize_context(vehicle_context)
    state_context = (
        f'Current exterior color: {find_color_by_name(current_color_name)["name"]}\n'
        f'Current view: {normalize_view_name(current_view) or "exterior"}\n'
        f'Current environment: {ctx["environment"]}\n'
        f'Current country: {ctx["country"]}\n'
        f'Current language: {ctx["language"]}\n'
        'Use this current state when answering. Return JSON only.'
    )

    return [
        {'role': 'system', 'content': build_system_prompt(ctx)},
        {'role': 'system', 'content': state_context},
        *history,
        {'role': 'user', 'content': message.strip()},
    ]


def call_groq_copilot(message, current_color_name, current_view, history, vehicle_context):
    api_key = os.environ.get('GROQ_API_KEY')
    if not api_key:
        raise RuntimeError('Groq API key is not configured.')

    payload = {
        'model': current_groq_model(),
        'temperature': 0.2,
        'max_tokens': 300,
        'response_format': {'type': 'json_object'},
        'messages': build_groq_messages(message, current_color_name, current_view, history, vehicle_context),
    }

    request_body = json.dumps(payload).encode('utf-8')
    request_headers = {
        'Content-Type': 'application/json',
        'Authorization': f'Bearer {api_key}',
        'Accept': 'application/json',
        'User-Agent': current_groq_user_agent(),
    }

    http_request = urllib_request.Request(
        GROQ_API_URL,
        data=request_body,
        headers=request_headers,
        method='POST',
    )

    timeout_seconds = float(os.environ.get('GROQ_TIMEOUT_SECONDS', DEFAULT_GROQ_TIMEOUT_SECONDS))

    try:
        with urllib_request.urlopen(http_request, timeout=timeout_seconds) as response:
            response_payload = json.loads(response.read().decode('utf-8'))
    except urllib_error.HTTPError as exc:
        error_body = exc.read().decode('utf-8', errors='replace')
        if 'error code: 1010' in error_body.lower():
            raise RuntimeError(
                'Groq request was blocked by Cloudflare (1010). '
                'The app now sends a browser-style User-Agent, so restart the server and try again.'
            ) from exc
        raise RuntimeError(f'Groq request failed with HTTP {exc.code}: {error_body}') from exc
    except urllib_error.URLError as exc:
        raise RuntimeError(f'Groq request failed: {exc.reason}') from exc

    content = (
        response_payload.get('choices', [{}])[0]
        .get('message', {})
        .get('content', '')
    )
    parsed = extract_json_object(content)
    reply = str(parsed.get('reply') or '').strip()
    actions = filter_actions_for_user_intent(message, normalize_actions(parsed.get('actions')))

    if not reply:
        raise RuntimeError('Groq response did not include a reply.')

    return {
        'reply': reply,
        'actions': actions,
        'provider': 'groq',
        'model': current_groq_model(),
    }


def run_copilot(message, current_color_name, current_view, history, vehicle_context=None):
    if groq_enabled():
        try:
            return call_groq_copilot(message, current_color_name, current_view, history, vehicle_context)
        except Exception as exc:
            app.logger.warning('Groq fallback activated: %s', exc)

    result = parse_copilot_message(message, current_color_name, vehicle_context)
    result['provider'] = 'demo'
    result['model'] = None
    return result


def serve_page(page_name):
    return send_from_directory(os.path.join('pages', page_name), 'index.html')


@app.route('/')
def index():
    return serve_page('landing')


@app.route('/country')
def country_page():
    return serve_page('country')


@app.route('/brands')
def brands_page():
    return serve_page('brands')


@app.route('/models')
def models_page():
    return serve_page('models')


@app.route('/configurator')
def configurator_page():
    return serve_page('configurator')


@app.route('/<path:path>')
def static_proxy(path):
    return send_from_directory(app.static_folder, path)


@app.route('/health')
def health():
    return {
        'status': 'ok',
        'groq_enabled': groq_enabled(),
        'groq_model': current_groq_model() if groq_enabled() else None,
    }


@app.post('/api/copilot')
def copilot():
    payload = request.get_json(silent=True) or {}
    message = (payload.get('message') or '').strip()
    current_color = payload.get('currentColor') or COLOR_OPTIONS[0]['name']
    current_view = payload.get('currentView') or 'exterior'
    history = sanitize_history(payload.get('history'))
    vehicle_context = normalize_context(payload.get('context'))

    if not message:
        return jsonify({'error': 'Message is required.'}), 400

    result = run_copilot(message, current_color, current_view, history, vehicle_context)
    return jsonify(result)


if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
