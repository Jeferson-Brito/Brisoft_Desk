import http from './http'

export const departmentsApi = {
  async list() {
    const response = await http.get('/departments')
    // Versões antigas retornavam setores de exemplo com IDs numéricos.
    // Os setores cadastrados pelo sistema usam UUID no banco.
    if (Array.isArray(response.data?.departments)) {
      response.data.departments = response.data.departments.filter(dept => !/^[1-8]$/.test(String(dept.id)))
    }
    return response
  },
  save:   (data)   => http.post('/departments', data),
  reorder:(departmentIds) => http.put('/departments/order', { departmentIds }),
  remove: (id)     => http.delete(`/departments/${id}`)
}
