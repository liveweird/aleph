package shop.web

const val API = "/api"
const val LOGIN_PATH = "$API/login"
const val MFA_PATH = "$LOGIN_PATH/mfa"
const val SSO_PATH_PREFIX = "/sso"
internal const val SSO_START_PATH = "$SSO_PATH_PREFIX/start"
const val CONFORMANCE_PATH = "/conformance"
const val QUERY = "/q?token=CANARY-query"

object Paths {
    const val USERS = "/users"
}
