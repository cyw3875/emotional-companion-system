package cn.cuc.edu.class11.repository;

import cn.cuc.edu.class11.entity.UserRoleRelationship;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface UserRoleRelationshipRepository extends JpaRepository<UserRoleRelationship, Long> {
    Optional<UserRoleRelationship> findByUserIdAndRoleName(String userId, String roleName);
    
    @Query("SELECT urr FROM UserRoleRelationship urr WHERE urr.userId = :userId AND urr.roleName = :roleName")
    Optional<UserRoleRelationship> findUserAndRoleRelationship(@Param("userId") String userId, @Param("roleName") String roleName);
}